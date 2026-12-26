/**
 * Xếp lịch giúp mình: ba câu trả lời thành một lịch trọn vẹn, không sinh cảnh báo nào.
 *
 * Thứ tự làm: chọn hướng đi cho từng ngày (`buildDays.ts`), đặt bữa tối trong phố trước
 * (để đường về không bị tính vào buổi sáng), đặt điểm bắt buộc, rồi lấp từng ngày bằng `ideasForSlot`:
 * điểm ở hướng xa trước, bữa trưa hợp đường, điểm trong phố sau, cuối cùng `reorderDay`.
 */
import { EDITOR_ORDER } from '../data/editorOrder';
import { BMT_ORIGIN, SLOTS, type Place, type Slot } from '../data/types';
import { chooseDays, isTown, type DayPlan } from './buildDays';
import { addsProblem, dayHealth, dayKeys, sunsetOf, type PlanContext } from './daySummary';
import { emptyPlan, movePlace, placeAt, type DayLength, type DayNumber, type Plan, type SlotKey } from './itinerary';
import { servesMeal } from './meals';
import { openAt, openDuring } from './openHours';
import { reorderDay } from './optimize';
import { ideasForSlot, insertIdea, type FillIdea } from './suggest';
import { isSunsetSpot } from './sunset';
import { slotTimeline } from './timeline';
import { parseDate } from './tripDate';

export type Taste = 'thien-nhien' | 'buon-lang' | 'an-uong' | 'ca-phe';
export type Pace = 'thong-tha' | 'vua' | 'day';
export interface BuildInput { days: DayLength; tastes: Taste[]; pace: Pace; must: string[]; startDate?: string }
export type LeftWhy = 'het-gio' | 'dong-cua' | 'qua-xa' | 'chua-chac';
export interface BuildResult {
  plan: Plan;
  /** Điểm bắt buộc không xếp được. */
  left: { id: string; why: LeftWhy }[];
  /** Số điểm chơi đã xếp (không tính quán ăn, chỗ ngủ). */
  sights: number;
  /** Trong đó bao nhiêu điểm đúng loại đã chọn (không chọn loại nào thì bằng `sights`). */
  matched: number;
  /** Đã chọn loại, mà loại đó chỉ đủ `matched` điểm cho chuyến này; phần còn lại là loại khác hoặc để trống. */
  short: boolean;
}

/** Số điểm chơi một ngày trọn; nửa ngày cuối được một nửa, làm tròn lên. */
export const PACE: Record<Pace, number> = { 'thong-tha': 2, vua: 3, day: 5 };
/** Số chỗ đầu danh sách biên tập mà hướng đi phải chừa cho. */
const CORE = 4;
/** Số điểm neo đặt trước mỗi ngày; phần còn lại lấp theo đường đi. */
const ANCHORS_PER_DAY = 2;
/** Đi vòng quá mức này để ăn thì thà để trống, người đi tự tìm dọc đường. */
const MAX_MEAL_DETOUR = 25;
/** Lái thêm quá mức này để ngắm hoàng hôn thì thôi. */
const MAX_SUNSET_DETOUR = 25;
/** Chơi ở thiên nhiên, buôn làng không kéo quá sau giờ mặt trời lặn chừng này. */
const AFTER_SUNSET = 15;
const isSightKind = (p: Place) => p.category !== 'an-uong' && p.category !== 'luu-tru';
const rank = (p: Place) => {
  const i = EDITOR_ORDER.indexOf(p.id);
  return i < 0 ? EDITOR_ORDER.length : i;
};
/** Chữ để so hai món: không dấu, chữ thường. */
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
const GENERIC = /^(quan|nha|tiem|pai)\b/;
/** Món chính và hai chữ đầu của tên ("bun do"). */
const dishOf = (p: Place) => {
  const name = plain(p.name).split(' ').slice(0, 2).join(' ');
  const main = p.dishes?.[0] && plain(p.dishes[0]);
  // Lẩu nào cũng là lẩu: hai nồi khác tên vẫn là một kiểu bữa.
  return [main, main && /^lau\b/.test(main) && 'lau', !GENERIC.test(name) && name].filter((x): x is string => !!x);
};
/** Bữa ngồi nấu tại bàn, không phải quà chiều. */
const tableMeal = (p: Place) => /^(lau|bo nhung)\b/.test(plain(p.dishes?.[0] ?? ''));
const sameDish = (a: Place, b: Place) => {
  const has = (x: string, y: string) => x === y || (y.includes(' ') && ` ${x} `.includes(` ${y} `));
  return dishOf(a).some((x) => dishOf(b).some((y) => has(x, y) || has(y, x)));
};
const slotKey = (day: DayNumber, slot: Slot) => `${day}-${slot}` as SlotKey;

/** Các buổi hợp với một điểm, buổi hợp nhất đứng đầu. Điểm hoàng hôn không bao giờ vào sáng hay trưa. */
function slotsFor(p: Place): Slot[] {
  const list = ((): Slot[] => {
    if (p.startsAt) return ['sang'];
    if (p.category === 'luu-tru') return ['toi'];
    // Quán chưa ghi bữa thì chỉ xếp vào trưa, tối, hoặc đúng buổi hợp nhất của nó.
    if (p.category === 'an-uong') return SLOTS.filter((s) => servesMeal(p, s) && (p.meals || s === 'trua' || s === 'toi' || s === p.bestSlot));
    if (p.bestSlot === 'toi') return ['toi'];
    if (p.category !== 'ca-phe') return ['sang', 'chieu'];
    // Buổi tối vẫn mời ngồi quán chỉ bán đồ uống; buổi trưa thì phải ăn được.
    return SLOTS.filter((s) => s === 'sang' || s === 'chieu' || (s === 'toi' && !!p.meals?.includes(s)) || servesMeal(p, s));
  })();
  const late = isSunsetSpot(p) ? list.filter((s) => s === 'chieu' || s === 'toi') : list;
  return [...late].sort((a, b) => Number(b === p.bestSlot) - Number(a === p.bestSlot));
}

/** Chưa chọn ngày đi: không xếp vào giờ mà có ngày mở cửa nhưng lúc đó đã đóng. */
function openEveryDay(p: Place, from: number, to: number): boolean {
  return [0, 1, 2, 3, 4, 5, 6].every((day) => {
    const at = openAt(p, day, from);
    return (at.state === 'dong' && at.closedAllDay) || openDuring(p, day, from, to) !== false;
  });
}

export function buildPlan(input: BuildInput, ctx: PlanContext): BuildResult {
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  const liked = (p: Place) => ctx.liked?.has(p.id) ?? false;
  const chosen = new Set(input.tastes);
  const wants = (t: Taste) => chosen.size === 0 || chosen.has(t);
  // Chỉ thích ăn uống: xen giữa các bữa là cà phê và quà chiều.
  const foodOnly = !wants('thien-nhien') && !wants('buon-lang') && !wants('ca-phe');
  const cafeCap = chosen.has('ca-phe') && chosen.size < 4 ? 2 : 1;
  const wanted = (p: Place) => isSightKind(p) && (foodOnly ? p.category === 'ca-phe' : wants(p.category as Taste));
  const usable = ctx.places.filter(
    (p) => !p.hidden && !p.unverified && p.tier !== 'lan-sau' && p.coordPrecision !== 'xa' && p.category !== 'luu-tru' &&
      // Phải hẹn thuyền: chỉ xếp khi được yêu cầu (bắt buộc) hay đã thả tim.
      (!p.board || liked(p)),
  );

  let plan: Plan = emptyPlan(input.days);
  if (parseDate(input.startDate)) plan.startDate = input.startDate;

  const placed = (id: string) => placeAt(plan, id) !== null;
  const plannedPlaces = () => ctx.places.filter((p) => placed(p.id));

  /** Thiên nhiên, buôn làng không rơi vào lúc trời tối; chưa chọn ngày thì tránh cả giờ có ngày đóng cửa. */
  const fine = (next: Plan, day: DayNumber): boolean =>
    dayKeys(next, day).every((key) =>
      slotTimeline(next, key, ctx.places, ctx.drive).every((t) => {
        const p = byId.get(t.id);
        if (!p) return true;
        if (!next.startDate && !openEveryDay(p, t.startMin, t.leaveMin)) return false;
        const daylight = (p.category === 'thien-nhien' || p.category === 'buon-lang') && p.bestSlot !== 'toi';
        return !daylight || t.leaveMin <= sunsetOf(next, day, p.lngLat) + AFTER_SUNSET;
      }),
    );

  /** Gợi ý đầu tiên hợp lệ cho một buổi, trong số `pool`. */
  const addBest = (day: DayNumber, slot: Slot, pool: Place[], accept: (idea: FillIdea) => boolean = () => true): boolean => {
    const here = pool.filter((p) => !placed(p.id) && slotsFor(p).includes(slot));
    if (!here.length) return false;
    const ideas = ideasForSlot(plan, slotKey(day, slot), { ...ctx, places: [...plannedPlaces(), ...here] }, { limit: 8 });
    for (const idea of ideas) {
      if (!accept(idea)) continue;
      const next = insertIdea(plan, idea);
      if (!fine(next, day)) continue;
      plan = next;
      return true;
    }
    return false;
  };

  /**
   * Đặt đúng điểm này vào một buổi, ở vị trí ít lái nhất mà không sinh cảnh báo. `watch`: điểm hoàng hôn ở buổi
   * chiều phải đứng chỗ ngắm được mặt trời lặn.
   */
  const tryPlace = (day: DayNumber, slot: Slot, p: Place, watch: boolean): { plan: Plan | null; closed: boolean; added: number } => {
    const before = dayHealth(plan, day, ctx);
    const key = slotKey(day, slot);
    const length = plan.slots[key]?.length ?? 0;
    let best: { plan: Plan; drive: number } | null = null;
    let closed = true;
    for (let index = 0; index <= length; index++) {
      const next = movePlace(plan, p.id, key, index);
      const after = dayHealth(next, day, ctx);
      if (!after.closed.has(p.id)) closed = false;
      if (addsProblem(before, after) || !fine(next, day)) continue;
      if (watch && slot === 'chieu' && isSunsetSpot(p) && !after.seen.has(p.id)) continue;
      if (!best || after.drive < best.drive) best = { plan: next, drive: after.drive };
    }
    return { plan: best?.plan ?? null, closed, added: best ? best.drive - before.drive : 0 };
  };

  /** Điểm có giờ tour: lùi giờ xuất phát vừa đủ để kịp. Xếp mới là xếp từ đầu, không theo giờ của lịch cũ. */
  const place = (day: DayNumber, slot: Slot, p: Place, watch = true): { done: boolean; closed: boolean } => {
    const before = plan;
    if (p.startsAt && slot === 'sang' && !plan.slots[slotKey(day, 'sang')]?.length) {
      const [h, m] = p.startsAt.split(':').map(Number);
      const leave = h * 60 + m - ctx.drive(BMT_ORIGIN.id, p.id);
      if (leave >= 300 && leave < (plan.dayStart?.[day] ?? 450)) plan = { ...plan, dayStart: { ...plan.dayStart, [day]: leave } };
    }
    const r = tryPlace(day, slot, p, watch);
    plan = r.plan ?? before;
    return { done: !!r.plan, closed: r.closed };
  };

  // ---- Hướng đi từng ngày ----
  const must = [...new Set(input.must)];
  const reasons = new Map<string, LeftWhy>();
  const mustPlaces = must.flatMap((id) => {
    const p = byId.get(id);
    if (p && !p.hidden && !p.unverified) return [p];
    reasons.set(id, 'chua-chac');
    return [];
  });

  const value = (p: Place) => (liked(p) ? 100 : 0) + (p.tier === 'goi-y' ? 30 : 15) + (EDITOR_ORDER.length - rank(p)) * 4;
  const days = chooseDays({
    length: input.days,
    townQuota: PACE[input.pace],
    sights: usable.filter((p) => wanted(p) && p.durationMin <= 240),
    // Chỗ ngủ ở xa không kéo cả ngày đi theo nó.
    must: mustPlaces.filter((p) => p.category !== 'luu-tru'),
    core: EDITOR_ORDER.slice(0, CORE).flatMap((id) => usable.filter((p) => p.id === id && wanted(p))),
    value,
    liked,
    fromTown: (id) => ctx.drive(BMT_ORIGIN.id, id),
  });

  const allowed = (d: DayPlan, slot: Slot, p: Place) => isTown(p) || (slot !== 'toi' && d.far.includes(p.cluster));

  const idsOn = (day: DayNumber) => dayKeys(plan, day).flatMap((k) => plan.slots[k] ?? []);
  const sightCount = (day: DayNumber) => idsOn(day).filter((id) => isSightKind(byId.get(id)!)).length;
  const cafesIn = (day: DayNumber, slot: Slot) =>
    (slot === 'sang' || slot === 'trua' ? (['sang', 'trua'] as const) : (['chieu', 'toi'] as const))
      .flatMap((s) => plan.slots[slotKey(day, s)] ?? [])
      .filter((id) => byId.get(id)!.category === 'ca-phe').length;

  /** Quán không trùng món với bữa nào đã xếp. */
  const fresh = (p: Place) => p.category !== 'an-uong' || !plannedPlaces().some((q) => q.category === 'an-uong' && sameDish(p, q));
  const hotpot = (p: Place) => dishOf(p).includes('lau');
  /** Đành lặp món thì được, nhưng nồi lẩu thứ hai còn đứng sau nữa. */
  const bearable = (p: Place) => !hotpot(p) || !plannedPlaces().some(hotpot);
  const mainDish = (p: Place) => plain(p.dishes?.[0] ?? '');
  /**
   * Hết quán khác, thà ăn lẩu lần nữa hơn để trống bữa: ngày chưa có lẩu, khác món đứng đầu.
   * Trả hai lượt thử: quán còn món khác để gọi, rồi mọi quán còn lại.
   */
  const lastResort = (day: DayNumber, pool: Place[]) => {
    if (idsOn(day).some((id) => hotpot(byId.get(id)!))) return [];
    const had = new Set(plannedPlaces().filter(hotpot).map(mainDish));
    const ok = pool.filter((p) => hotpot(p) && !had.has(mainDish(p)));
    return [ok.filter((p) => p.dishes?.some((d) => !/^lau\b/.test(plain(d)))), ok];
  };

  // ---- Điểm chơi hợp một buổi, và hoàng hôn ----
  const target = (d: DayPlan) => (d.half ? Math.ceil(PACE[input.pace] / 2) : PACE[input.pace]);
  const snack = (p: Place, slot: Slot) => foodOnly && slot === 'chieu' && p.category === 'an-uong' && !!p.meals && servesMeal(p, slot) && !tableMeal(p);
  type Kind = (p: Place, slot: Slot) => boolean;
  const liking: Kind = (p) => wanted(p);
  const sightPool = (d: DayPlan, slot: Slot, extra: (p: Place) => boolean, kind: Kind = liking) =>
    usable.filter(
      (p) =>
        kind(p, slot) &&
        fresh(p) &&
        allowed(d, slot, p) &&
        extra(p) &&
        // Quà chiều một quán là đủ, không nối ba bốn quán liền nhau.
        (p.category !== 'an-uong' || !plan.slots[slotKey(d.day, 'chieu')]?.some((id) => byId.get(id)!.category === 'an-uong')) &&
        (p.category !== 'ca-phe' || cafesIn(d.day, slot) < cafeCap),
    );
  /** Ngày đã có bữa tối, kể cả bữa sớm ở quán ngắm hoàng hôn cuối chiều. */
  const dined = (day: DayNumber) =>
    [...(plan.slots[slotKey(day, 'toi')] ?? []), ...(plan.slots[slotKey(day, 'chieu')] ?? []).filter((id) => slotsFor(byId.get(id)!)[0] === 'toi')]
      .some((id) => byId.get(id)!.category === 'an-uong');
  /** Ngày đã có lúc ngồi ngắm mặt trời lặn. */
  const watched = (day: DayNumber) => dayHealth(plan, day, ctx).seen.size > 0;
  /** Để dành cuối buổi chiều cho một điểm hoàng hôn hợp đường: thả tim trước, rồi chỗ nên đi, rồi chỗ ít phải vòng. */
  const addSunset = (d: DayPlan): boolean => {
    if (d.half || sightCount(d.day) >= target(d) || watched(d.day)) return false;
    const asked = (p: Place) => liked(p) || must.includes(p.id);
    const [best] = sightPool(d, 'chieu', (p) => isSunsetSpot(p) && slotsFor(p)[0] === 'chieu' && !placed(p.id))
      .map((p) => ({ p, ...tryPlace(d.day, 'chieu', p, true) }))
      .filter((r) => r.plan && r.added <= MAX_SUNSET_DETOUR)
      .sort((a, b) => Number(asked(b.p)) - Number(asked(a.p)) || Number(b.p.tier === 'goi-y') - Number(a.p.tier === 'goi-y') || a.added - b.added || a.p.id.localeCompare(b.p.id));
    if (!best) return false;
    plan = best.plan!;
    return true;
  };

  // ---- Điểm bắt buộc và bữa tối ----
  const placeMust = (p: Place) => {
    const candidates = days
      .filter((d) => isTown(p) || d.far.includes(p.cluster))
      // Điểm trong phố ưu tiên ngày ở phố; trong số bằng nhau, ngày đang ít điểm hơn.
      .sort((a, b) => (isTown(p) ? a.far.length - b.far.length : 0) || sightCount(a.day) - sightCount(b.day) || a.day - b.day);
    let tried = 0;
    let allClosed = true;
    // Điểm hoàng hôn: ăn tối sau khi đã ngắm ở điểm khác, rồi tới ngày nào ngắm được ngay ở đó, hết mới đành ngồi
    // giữa chiều hay tới khi trời đã tối.
    const rounds: { ok: (d: DayPlan, slot: Slot) => boolean; watch: boolean }[] = isSunsetSpot(p)
      ? [
          { ok: (d, slot) => slot === 'toi' && watched(d.day) && !dined(d.day), watch: true },
          { ok: (_, slot) => slot === 'chieu', watch: true },
          { ok: () => true, watch: false },
        ]
      : [{ ok: () => true, watch: true }];
    for (const { ok, watch } of rounds) {
      for (const d of candidates) {
        for (const slot of slotsFor(p)) {
          if (!dayKeys(plan, d.day).includes(slotKey(d.day, slot)) || !allowed(d, slot, p) || !ok(d, slot)) continue;
          const r = place(d.day, slot, p, watch);
          if (r.done) return;
          tried++;
          allClosed &&= r.closed;
        }
      }
    }
    const tooFar = !candidates.length || ctx.drive(BMT_ORIGIN.id, p.id) * 2 >= 240;
    reasons.set(p.id, tried && allClosed ? 'dong-cua' : tooFar ? 'qua-xa' : 'het-gio');
  };

  // Lịch nào cũng về Buôn Ma Thuột mỗi tối: chỗ ngủ ở xa thì không xếp được cho đúng.
  for (const p of mustPlaces.filter((x) => x.category === 'luu-tru' && !isTown(x))) reasons.set(p.id, 'qua-xa');
  const todo = (p: Place) => !placed(p.id) && !reasons.has(p.id);
  for (const p of mustPlaces.filter((x) => slotsFor(x).join() === 'toi' && todo(x))) placeMust(p);
  // Quán bắt buộc hợp buổi tối nhất thì chính nó là bữa tối.
  // Bữa tối ở điểm hoàng hôn đi sau một điểm ngắm; không có điểm ngắm nào thì ngắm luôn ở quán.
  for (const p of mustPlaces.filter((x) => x.category === 'an-uong' && slotsFor(x)[0] === 'toi' && todo(x))) {
    if (isSunsetSpot(p) && !days.some((d) => watched(d.day) && !dined(d.day))) days.some(addSunset);
    placeMust(p);
  }
  // Quán hoàng hôn không tự làm bữa tối: cuối chiều để dành cho điểm ngắm.
  const dinners = usable.filter((p) => p.category === 'an-uong' && isTown(p) && !isSunsetSpot(p) && !must.includes(p.id));
  for (const d of days) {
    if (d.half || dined(d.day)) continue;
    // Chỉ lặp món khi không còn quán nào khác hợp đường và giờ.
    [dinners.filter(fresh), dinners.filter(bearable), ...lastResort(d.day, dinners)].some((pool) => addBest(d.day, 'toi', pool));
  }
  const order = (p: Place) => (p.startsAt ? 0 : isTown(p) ? 2 : 1);
  for (const p of mustPlaces.filter(todo).sort((a, b) => order(a) - order(b))) placeMust(p);

  // ---- Lấp từng ngày ----
  const addSight = (d: DayPlan, slot: Slot, extra: (p: Place) => boolean = () => true, kind?: Kind) =>
    sightCount(d.day) < target(d) && addBest(d.day, slot, sightPool(d, slot, extra, kind));
  /** Sáng, chiều lần lượt mỗi buổi một điểm cho tới khi đủ hoặc không thêm được. */
  const rounds = (d: DayPlan, extra: (slot: Slot) => (p: Place) => boolean) => {
    const slots: Slot[] = d.half ? ['sang'] : ['sang', 'chieu'];
    let added = true;
    while (added) {
      added = false;
      for (const slot of emptiestFirst(d.day, slots)) added = addSight(d, slot, extra(slot)) || added;
    }
  };

  const sightIn = (day: DayNumber, slot: Slot) => !!plan.slots[slotKey(day, slot)]?.some((id) => isSightKind(byId.get(id)!));
  const inDaytime = (day: DayNumber) => sightIn(day, 'sang') || sightIn(day, 'chieu');
  // Ngày đi xa: buổi sáng không ghé phố, để khỏi vòng đi vòng lại.
  const onWay = (d: DayPlan, slot: Slot) => (p: Place) => slot !== 'sang' || !d.far.length || d.far.includes(p.cluster);
  const addLunch = (d: DayPlan): boolean => {
    if (plan.slots[slotKey(d.day, 'trua')]?.length) return false;
    const cafe = wants('ca-phe') && cafesIn(d.day, 'trua') < cafeCap;
    const eats = usable.filter((p) => allowed(d, 'trua', p) && servesMeal(p, 'trua') && (p.category === 'an-uong' || cafe));
    const nearby = (idea: FillIdea) => idea.addedDriveMin <= MAX_MEAL_DETOUR;
    // Ưu tiên quán ngay vùng vừa chơi buổi sáng, rồi quán khác; không có quán nào hợp đường mới tới cà phê.
    const last = byId.get(plan.slots[slotKey(d.day, 'sang')]?.at(-1) ?? '');
    const around = eats.filter((p) => !!last && !isTown(last) && p.cluster === last.cluster);
    const restaurants = (list: Place[]) => list.filter((p) => p.category === 'an-uong');
    const pools = [restaurants(around), restaurants(eats), eats];
    const tries = [
      ...pools.map((pool) => pool.filter(fresh)),
      ...pools.map((pool) => pool.filter(bearable)),
      ...pools.flatMap((pool) => lastResort(d.day, pool)),
    ];
    return tries.some((pool) => addBest(d.day, 'trua', pool, nearby));
  };
  /** Buổi đang ít điểm chơi đứng trước, để không dồn hết vào sáng rồi bỏ trống chiều. */
  const emptiestFirst = (day: DayNumber, slots: Slot[]) => {
    const count = (s: Slot) => (plan.slots[slotKey(day, s)] ?? []).filter((id) => isSightKind(byId.get(id)!)).length;
    return [...slots].sort((a, b) => count(a) - count(b));
  };
  // ---- Tour có giờ, điểm thả tim, rồi điểm neo ----
  const farOnly = (d: DayPlan) => (p: Place) => d.far.includes(p.cluster);
  for (const d of days.filter((x) => x.far.length)) {
    const tours = sightPool(d, 'sang', (p) => farOnly(d)(p) && !!p.startsAt && !placed(p.id));
    for (const p of tours.sort((a, b) => value(b) - value(a) || a.id.localeCompare(b.id))) {
      if (sightCount(d.day) >= target(d) || place(d.day, 'sang', p).done) break;
    }
  }
  const anchored = new Map<DayNumber, number>();
  /** Đặt một điểm cho trước vào ngày đúng hướng đang vắng nhất, không sinh cảnh báo; trả ngày đã đặt. */
  const reserve = (p: Place, fits: (d: DayPlan) => boolean): DayNumber | null => {
    if (placed(p.id) || reasons.has(p.id)) return null;
    const open = days
      .filter((d) => (isTown(p) || d.far.includes(p.cluster)) && sightCount(d.day) < target(d) && fits(d))
      // Điểm trong phố ưu tiên ngày ở phố và nửa ngày cuối.
      .sort((a, b) => (isTown(p) ? a.far.length - b.far.length : 0) || sightCount(a.day) - sightCount(b.day) || a.day - b.day);
    for (const d of open) {
      for (const slot of emptiestFirst(d.day, slotsFor(p))) {
        if (!dayKeys(plan, d.day).includes(slotKey(d.day, slot)) || !allowed(d, slot, p) || !onWay(d, slot)(p)) continue;
        if (sightPool(d, slot, (x) => x.id === p.id).length && place(d.day, slot, p).done) return d.day;
      }
    }
    return null;
  };
  const byValue = (a: Place, b: Place) => value(b) - value(a) || a.id.localeCompare(b.id);
  for (const p of usable.filter((x) => liked(x) && wanted(x)).sort(byValue)) reserve(p, () => true);
  const anchor = (p: Place) => {
    // Ngoài mấy chỗ đầu danh sách, điểm trong phố không chen vào ngày đang đi xa.
    const day = reserve(p, (d) => (anchored.get(d.day) ?? 0) < ANCHORS_PER_DAY && (rank(p) < CORE || !isTown(p) || !d.far.length));
    if (day) anchored.set(day, (anchored.get(day) ?? 0) + 1);
  };
  const anchors = usable.filter((x) => wanted(x) && rank(x) < EDITOR_ORDER.length).sort((a, b) => rank(a) - rank(b));
  for (const p of anchors.filter((x) => rank(x) < CORE)) anchor(p);
  // Mấy chỗ đáng đi nhất đã có chỗ: để dành cuối chiều cho hoàng hôn trước khi lấp tiếp.
  for (const d of days) addSunset(d);
  for (const p of anchors.filter((x) => rank(x) >= CORE)) anchor(p);

  // Mỗi ngày ở phố giữ sẵn một điểm ban ngày, để ngày trước không lấy hết điểm của ngày sau.
  for (const d of days.filter((x) => !x.far.length && !inDaytime(x.day))) {
    if (!addSight(d, 'sang') && !d.half) addSight(d, 'chieu');
  }

  for (const d of days) {
    if (d.far.length) rounds(d, () => farOnly(d));
    rounds(d, (slot) => onWay(d, slot));
    if (addLunch(d)) rounds(d, (slot) => onWay(d, slot));
    if (!d.half) addSight(d, 'toi');
  }

  // Quà chiều xếp sau mọi bữa trưa, kẻo quà ăn hết món lạ của các bữa chính.
  for (const d of days.filter((x) => !x.half)) addBest(d.day, 'chieu', sightPool(d, 'chieu', () => true, snack));

  // Sở thích là ưu tiên, không phải bộ lọc: chỗ còn trống thì lấp bằng điểm nên đi của loại khác.
  const other: Kind = (p) => isSightKind(p) && !wanted(p);
  const addOther = (d: DayPlan, slot: Slot) =>
    (['goi-y', 'them'] as const).some((tier) => addSight(d, slot, (p) => p.tier === tier && onWay(d, slot)(p), other));
  const slotsOf = (d: DayPlan): Slot[] => (d.half ? ['sang'] : ['sang', 'chieu']);
  // Lần lượt từng ngày, mỗi buổi trống một điểm, để ngày trước không lấy hết.
  for (const slot of ['sang', 'chieu'] as const) {
    for (const d of days) if (slotsOf(d).includes(slot) && !sightIn(d.day, slot)) addOther(d, slot);
  }
  // Còn thiếu so với nhịp thì thêm tiếp (loại đã chọn đã được xếp hết sức ở trên).
  let grew = true;
  while (grew) {
    grew = false;
    for (const d of days) for (const slot of emptiestFirst(d.day, slotsOf(d))) grew = addOther(d, slot) || grew;
  }
  const matchedOn = (day: DayNumber) => idsOn(day).filter((id) => wanted(byId.get(id)!)).length;
  for (const d of days) {
    addLunch(d);
    const shorter = reorderDay(plan, d.day, ctx);
    if (shorter && fine(shorter.plan, d.day)) plan = shorter.plan;
  }

  const matched = days.reduce((s, d) => s + matchedOn(d.day), 0);
  return {
    plan,
    left: must.flatMap((id) => (reasons.has(id) ? [{ id, why: reasons.get(id)! }] : [])),
    sights: days.reduce((s, d) => s + sightCount(d.day), 0),
    matched,
    short: chosen.size > 0 && chosen.size < 4 && matched < days.reduce((s, d) => s + target(d), 0),
  };
}
