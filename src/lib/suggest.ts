/** Gợi ý lấp chỗ trống và tìm chỗ ăn. Mọi gợi ý đều đã thử vào lịch và không sinh cảnh báo mới. */
import { BMT_ORIGIN, type Category, type Place, type Slot } from '../data/types';
import { addsProblem, dayHealth, dayKeys, dayOf, sunsetOf, weekdayOf, type PlanContext } from './daySummary';
import {
  dayEnds,
  activeSlotKeys,
  isCustom,
  movePlace,
  placeAt,
  removeFromPlan,
  type Plan,
  type SlotKey,
} from './itinerary';
import { servesMeal } from './meals';
import { openDuring } from './openHours';
import { isSunsetSpot } from './sunset';
import { arrivalAt, slotStart, slotTimeline } from './timeline';

export type { PlanContext };
export interface FillIdea { placeId: string; slot: SlotKey; index: number; addedDriveMin: number; startMin: number; leaveMin: number; freeAfterMin: number; liked: boolean }

const DEFAULT_LIMIT = 3;
const BREAKFAST_BEFORE = 540;
/** Đi ăn xa hơn chừng này phút đường vòng thì không gợi ý, trừ quán đã thả tim. */
const MEAL_DETOUR_MAX = 45;

const slotName = (key: SlotKey): Slot => key.split('-')[1] as Slot;
const mealSlot = (slot: Slot) => slot === 'trua' || slot === 'toi';
/** Không đưa người lạ đường tới chỗ ẩn, chưa xác minh, vị trí mơ hồ hay để lần sau. */
const reliable = (p: Place) => !p.hidden && !p.unverified && p.coordPrecision !== 'xa' && p.tier !== 'lan-sau';
/** Phải hẹn thuyền thì không tự đề xuất, trừ khi đã thả tim. */
const needsBoat = (p: Place, liked?: ReadonlySet<string>) => !!p.board && !liked?.has(p.id);

export interface ScoreInput {
  place: Place;
  slot: Slot;
  slotStartMin: number;
  liked: boolean;
  /** Buổi đã có chỗ ăn (`servesMeal`). */
  hasRestaurant: boolean;
  addedDriveMin: number;
  /** Chỉ cho bữa trưa: phút lái từ chỗ đang đứng tới quán. */
  awayMin?: number;
  /** Loại của điểm ngay trước và ngay sau trong ngày. */
  neighbours: Category[];
  startMin: number;
  leaveMin: number;
  sunsetMin: number;
  knownOpen: boolean;
}

/** Điểm càng cao càng đứng trước. Mỗi dòng là một luật; đổi trọng số thì sửa test theo. */
export function scoreIdea(x: ScoreInput): number {
  const { place, slot } = x;
  const eatery = place.category === 'an-uong';
  // Bữa sáng chỉ còn là bữa sáng khi đi trước 9:00.
  const breakfast = slot === 'sang' && x.slotStartMin < BREAKFAST_BEFORE;
  const mealFits = !!place.meals?.includes(slot) && (slot !== 'sang' || breakfast);
  const mealNeeded = mealSlot(slot) || (breakfast && mealFits);
  let score = 0;
  if (eatery && mealNeeded && !x.hasRestaurant) score += 1000; // chưa có chỗ ăn: quán lên đầu
  if (x.hasRestaurant && (eatery || (mealSlot(slot) && servesMeal(place, slot)))) score -= 300; // đã có chỗ ăn rồi
  if (x.liked) score += 100;
  if (place.bestSlot === slot) score += 30;
  else if (place.bestSlot === 'bat-ky') score += 15;
  if (mealFits) score += 20;
  if (eatery && place.meals && !place.meals.includes(slot)) score -= 60; // quán không bán bữa này
  if (place.tier === 'goi-y') score += 20;
  if (place.goodFor?.includes('hoang-hon') && x.startMin <= x.sunsetMin && x.leaveMin >= x.sunsetMin - 30) score += 25;
  if (x.neighbours.includes(place.category)) score -= 15; // đổi không khí
  if (!x.knownOpen) score -= 20; // chưa rõ giờ mở: tới nơi có thể đóng cửa
  if (place.singleSource) score -= 8;
  // Đang đói thì quán gần chỗ đang đứng hơn quán "tiện đường về" cách cả tiếng.
  return score - x.addedDriveMin - (x.awayMin ?? 0); // mỗi phút đi vòng trừ 1 điểm
}

export function ideasForSlot(
  plan: Plan,
  slot: SlotKey,
  ctx: PlanContext,
  opts: { limit?: number; sameAs?: string } = {},
): FillIdea[] {
  if (!activeSlotKeys(plan.days).includes(slot)) return [];
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  const { limit = DEFAULT_LIMIT, sameAs } = opts;
  const category = sameAs === undefined ? undefined : byId.get(sameAs)?.category;
  if (sameAs !== undefined && category === undefined) return [];
  const base = sameAs === undefined ? plan : removeFromPlan(plan, sameAs);

  const day = dayOf(slot);
  const name = slotName(slot);
  const items = base.slots[slot] ?? [];
  // Chỉ đưa vào phép tính các điểm có trong lịch và điểm đang thử: nhanh hơn nhiều khi dữ liệu dày.
  const planned = ctx.places.filter((p) => placeAt(base, p.id) !== null);
  const booked = items.reduce((s, id) => s + (byId.get(id)?.durationMin ?? base.custom[id as `c_${string}`]?.durationMin ?? 0), 0);
  const before = dayHealth(base, day, { ...ctx, places: planned });
  const room = before.walk.find((w) => w.key === slot)!.load.capacityMin - booked;
  const weekday = weekdayOf(base, day);
  const slotStartMin = slotStart(base, slot, planned, ctx.drive);
  const hasRestaurant = items.some((id) => {
    const p = byId.get(id);
    return !!p && servesMeal(p, name);
  });

  // Vừa ăn trưa thì buổi chiều không rủ thêm một bữa no; cà phê vẫn được.
  const lunched =
    name === 'chieu' && sameAs === undefined && (base.slots[`${day}-trua`] ?? []).some((id) => byId.has(id) && servesMeal(byId.get(id)!, 'trua'));

  const fits = (p: Place): boolean => {
    if (lunched && p.category === 'an-uong') return false;
    if (p.id === sameAs || placeAt(base, p.id) !== null || !reliable(p) || needsBoat(p, ctx.liked) || p.category === 'luu-tru') return false;
    if (category !== undefined && p.category !== category) return false;
    if (name === 'trua' && !servesMeal(p, 'trua')) return false;
    // Quán ghi rõ bán bữa nào thì chỉ gợi ý đúng buổi đó.
    if (p.category === 'an-uong' && !servesMeal(p, name)) return false;
    if (p.startsAt && name !== 'sang') return false;
    return p.durationMin <= room;
  };

  // Các điểm của ngày theo thứ tự đi: đủ để tính quãng đi vòng mà chưa cần dựng lại cả ngày.
  const keys = dayKeys(base, day);
  const path = keys.flatMap((k) => base.slots[k] ?? []).filter((id) => !isCustom(base, id));
  const earlier = keys.slice(0, keys.indexOf(slot)).flatMap((k) => base.slots[k] ?? []).filter((id) => !isCustom(base, id)).length;
  const ends = dayEnds(base, day, planned);
  // Ngày chưa đi đâu mà thêm một chỗ thì tối về Buôn Ma Thuột.
  const home = path.length ? ends.to : BMT_ORIGIN.id;
  const detour = (id: string, index: number): number => {
    const i = earlier + items.slice(0, index).filter((x) => !isCustom(base, x)).length;
    const prev = path[i - 1] ?? ends.from;
    const next = path[i] ?? home;
    // Ngày chưa có điểm nào thì chưa có chặng để bỏ đi.
    return ctx.drive(prev, id) + ctx.drive(id, next) - (path.length ? ctx.drive(prev, next) : 0);
  };

  /** Phút lái từ điểm ngay trước vị trí `index` (chưa có điểm nào thì từ chỗ ngủ đêm trước) tới quán trưa. */
  const away = (id: string, index: number): number | undefined =>
    name === 'trua'
      ? ctx.drive(path[earlier + items.slice(0, index).filter((x) => !isCustom(base, x)).length - 1] ?? ends.from, id)
      : undefined;

  /** Vị trí ít đi vòng nhất mà không sinh cảnh báo mới. Bằng nhau: quán ăn đứng đầu buổi, chỗ khác xếp sau cùng. */
  const bestSpot = (place: Place) => {
    const known = { ...ctx, places: [...planned, place] };
    const positions = Array.from({ length: items.length + 1 }, (_, index) => ({ index, added: detour(place.id, index) })).sort(
      (a, b) => a.added - b.added || (place.category === 'an-uong' ? a.index - b.index : b.index - a.index),
    );
    const tooFar = place.category === 'an-uong' && !ctx.liked?.has(place.id);
    for (const { index, added } of positions) {
      if (tooFar && added > MEAL_DETOUR_MAX) break; // đã xếp từ ít vòng nhất
      const next = movePlace(base, place.id, slot, index);
      const after = dayHealth(next, day, known);
      const here = after.walk.find((w) => w.key === slot)!;
      if (here.load.overloaded) continue;
      // Gồm cả chính điểm này đóng cửa, trễ tour, hoàng hôn, và điểm khác bị đẩy lùi.
      if (addsProblem(before, after)) continue;
      // Rủ tới điểm hoàng hôn vào buổi chiều thì phải ngắm được mặt trời lặn.
      if (name === 'chieu' && isSunsetSpot(place) && !after.seen.has(place.id)) continue;
      const t = here.line.find((x) => x.id === place.id)!;
      return { index, added, next, freeAfterMin: here.load.capacityMin - here.load.usedMin, start: t.startMin, leave: t.leaveMin };
    }
    return null;
  };

  // Điểm trần của mỗi chỗ: coi như ít vòng nhất, đúng giờ hoàng hôn, chắc chắn đang mở, không trùng loại
  // bên cạnh. Thử vào lịch (phần tốn) theo điểm trần, và dừng khi không còn chỗ nào chen được vào tốp đầu.
  const candidates = ctx.places
    .filter(fits)
    .map((place) => {
      const sunsetMin = sunsetOf(base, day, place.lngLat);
      const input: ScoreInput = {
        place,
        slot: name,
        slotStartMin,
        liked: ctx.liked?.has(place.id) ?? false,
        hasRestaurant,
        addedDriveMin: Math.min(...Array.from({ length: items.length + 1 }, (_, i) => detour(place.id, i))),
        // Mức nhỏ nhất qua mọi vị trí, để điểm trần không thấp hơn điểm thật.
        awayMin: name === 'trua' ? Math.min(...Array.from({ length: items.length + 1 }, (_, i) => away(place.id, i)!)) : undefined,
        neighbours: [],
        startMin: sunsetMin,
        leaveMin: sunsetMin,
        sunsetMin,
        knownOpen: !!place.open,
      };
      return { input, ceiling: scoreIdea(input) };
    })
    .sort((a, b) => b.ceiling - a.ceiling);

  const rank = (a: { score: number; idea: FillIdea }, b: { score: number; idea: FillIdea }) =>
    b.score - a.score || a.idea.placeId.localeCompare(b.idea.placeId);
  const found: { idea: FillIdea; score: number }[] = [];
  for (const { input, ceiling } of candidates) {
    if (limit <= 0 || (found.length >= limit && ceiling < found[limit - 1].score)) break;
    const { place } = input;
    const best = bestSpot(place);
    if (!best) continue;

    const order = keys.flatMap((k) => best.next.slots[k] ?? []).flatMap((id) => (id === place.id ? place : (byId.get(id) ?? [])));
    const at = order.indexOf(place);
    const score = scoreIdea({
      ...input,
      addedDriveMin: best.added,
      awayMin: away(place.id, best.index),
      neighbours: [order[at - 1], order[at + 1]].flatMap((p) => p?.category ?? []),
      startMin: best.start,
      leaveMin: best.leave,
      knownOpen: openDuring(place, weekday, best.start, best.leave) === true,
    });
    found.push({
      score,
      idea: {
        placeId: place.id,
        slot,
        index: best.index,
        addedDriveMin: best.added,
        startMin: best.start,
        leaveMin: best.leave,
        freeAfterMin: best.freeAfterMin,
        liked: input.liked,
      },
    });
    found.sort(rank);
  }
  return found
    .slice(0, limit)
    .map((x) => x.idea);
}

/** Thêm đúng vị trí đã tính. Ý cũ (điểm đã xếp, buổi không còn) thì giữ nguyên lịch. Đổi chỗ: bỏ điểm cũ trước. */
export function insertIdea(plan: Plan, idea: FillIdea): Plan {
  const at = placeAt(plan, idea.placeId);
  if ((at !== null && at !== 'unscheduled') || !activeSlotKeys(plan.days).includes(idea.slot)) return plan;
  return movePlace(plan, idea.placeId, idea.slot, idea.index);
}

/**
 * Chỗ ăn không đóng lúc tới nơi, gần nhất trước, tính từ điểm ngay trước bữa đó.
 * `unsure`: không đủ giờ mở để biết chắc lúc đó quán có mở.
 */
export function mealsNear(plan: Plan, slot: SlotKey, ctx: PlanContext, limit = DEFAULT_LIMIT): { placeId: string; driveMin: number; unsure?: true }[] {
  if (!activeSlotKeys(plan.days).includes(slot)) return [];
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  const day = dayOf(slot);
  const name = slotName(slot);
  const earlier = activeSlotKeys(plan.days).filter((k) => dayOf(k) === day);
  const meal = (id: string) => byId.get(id)?.category === 'an-uong';
  // Mọi thứ đã làm trước bữa, gồm cả mục riêng; quán đã xếp trong chính buổi này không tính.
  const done = earlier
    .slice(0, earlier.indexOf(slot) + 1)
    .flatMap((k) => slotTimeline(plan, k, ctx.places, ctx.drive).filter((t) => !(k === slot && meal(t.id))));
  const from = done.filter((t) => byId.has(t.id)).pop()?.id ?? dayEnds(plan, day, ctx.places).from;
  const leaveAt = done.at(-1)?.leaveMin ?? (name === 'sang' ? slotStart(plan, slot, ctx.places, ctx.drive) : 0);
  // Trong buổi này chưa có gì trước bữa thì bữa mở đầu buổi: không sớm hơn mốc của buổi.
  const first = !slotTimeline(plan, slot, ctx.places, ctx.drive).some((t) => !meal(t.id));
  const weekday = weekdayOf(plan, day);

  return ctx.places
    .filter((p) => p.id !== from && reliable(p) && !needsBoat(p, ctx.liked))
    .filter((p) => servesMeal(p, name))
    .flatMap((p) => {
      const driveMin = ctx.drive(from, p.id);
      const arrive = arrivalAt(name, first, leaveAt, driveMin);
      const open = openDuring(p, weekday, arrive, arrive + p.durationMin);
      return open === false ? [] : [{ placeId: p.id, driveMin, unsure: open === null ? (true as const) : undefined }];
    })
    .sort((a, b) => a.driveMin - b.driveMin || Number(a.unsure) - Number(b.unsure) || a.placeId.localeCompare(b.placeId))
    .slice(0, limit)
    .map(({ placeId, driveMin, unsure }) => ({ placeId, driveMin, ...(unsure && { unsure }) }));
}
