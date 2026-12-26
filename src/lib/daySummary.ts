/** Tóm tắt và cảnh báo của một ngày. Phần đo ngày (`dayHealth`) dùng chung cho gợi ý và sắp lại. */
import type { Place, Slot } from '../data/types';
import {
  activeSlotKeys,
  DEFAULT_PEOPLE,
  removeFromPlan,
  type DayNumber,
  type Plan,
  type SlotKey,
} from './itinerary';
import { servesMeal } from './meals';
import { groupCost, placeCosts, splitMoney } from './costTable';
import { closedSince, openAt, openDuring } from './openHours';
import { addBeforeSunset, isSunsetSpot, sunsetOf } from './sunset';
import { daySlots, type DaySlot } from './timeline';
import { dayDate } from './tripDate';

export interface PlanContext { places: Place[]; drive: (a: string, b: string) => number; liked?: ReadonlySet<string> }
export interface DaySummary {
  driveMin: number;
  playMin: number;
  /** Vé và ăn của một người, theo cùng bảng giá với mục Chi phí; `missing` là id các điểm chưa có giá. */
  cost: { from: number; to: number; missing: string[] } | null;
  /** Giờ về tới nơi ngủ: Buôn Ma Thuột, hay chỗ lưu trú trong lịch. */
  endMin: number | null;
}
interface ClosedTimes { opensAt?: number; closedSince?: number; closesAt?: number }

export type DayWarning =
  /**
   * Không mở trọn lúc ở đó. Nhiều nhất một trong ba giờ: `opensAt` (tới lúc chưa mở), `closedSince` (đã đóng
   * trước khi tới), `closesAt` (đang mở lúc tới nhưng đóng trước khi rời). Không có giờ nào và không
   * `closedAllDay`: chưa chọn ngày đi mà mỗi ngày một giờ.
   */
  | ({ kind: 'dong-cua'; placeId: string; slot: SlotKey; closedAllDay: boolean; fix?: SlotKey } & ClosedTimes)
  | { kind: 'qua-gio'; slot: SlotKey; overMin: number; minor: boolean; dropId?: string }
  | { kind: 'lai-nhieu'; driveMin: number }
  | { kind: 'mat-hoang-hon'; placeId: string; slot: SlotKey; sunsetMin: number; startMin: number }
  /** Điểm hoàng hôn ở buổi chiều mà còn điểm khác đứng sau, nên rời đi trước khi mặt trời lặn. */
  | { kind: 'som-hoang-hon'; placeId: string; slot: SlotKey; sunsetMin: number };

const LONG_DRIVE_MIN = 240;
const MINOR_OVER_MIN = 15;

export const dayOf = (key: SlotKey): DayNumber => Number(key[0]) as DayNumber;
export const dayKeys = (plan: Plan, day: DayNumber): SlotKey[] => activeSlotKeys(plan.days).filter((k) => dayOf(k) === day);
export const weekdayOf = (plan: Plan, day: DayNumber): number | null => dayDate(plan, day)?.getDay() ?? null;

export { sunsetOf };

/** Các buổi đang dùng của một ngày trên dòng thời gian thật. */
export function walkDay(plan: Plan, day: DayNumber, ctx: PlanContext): DaySlot[] {
  const keys = dayKeys(plan, day);
  return daySlots(plan, day, ctx.places, ctx.drive).filter((s) => keys.includes(s.key));
}

/** Sau lặn chừng này phút thì thiên nhiên, buôn làng coi như tối. */
const DUSK_MIN = 15;

export interface Health {
  drive: number;
  walk: DaySlot[];
  /** Điểm không mở trọn lúc ở đó. */
  closed: Set<string>;
  over: Map<SlotKey, number>;
  /** Phút trễ tour giờ cố định. */
  late: Map<string, number>;
  missedSunset: Map<string, { slot: SlotKey; sunsetMin: number; startMin: number }>;
  /** Điểm hoàng hôn giữa buổi chiều: rời đi trước lúc lặn. */
  tooEarly: Map<string, { slot: SlotKey; sunsetMin: number }>;
  /** Điểm hoàng hôn đang ngồi lúc mặt trời lặn. */
  seen: Set<string>;
  /** Còn ở chỗ không đèn khi trời đã tối. Không thành cảnh báo, nhưng không ai được đề nghị tạo ra nó. */
  dark: Set<string>;
}

export function dayHealth(plan: Plan, day: DayNumber, ctx: PlanContext): Health {
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  const weekday = weekdayOf(plan, day);
  const h: Health = { drive: 0, walk: walkDay(plan, day, ctx), closed: new Set(), over: new Map(), late: new Map(), missedSunset: new Map(), tooEarly: new Map(), seen: new Set(), dark: new Set() };
  for (const { key, load, line } of h.walk) {
    for (const leg of load.legs) h.drive += leg.minutes;
    if (load.overloaded) h.over.set(key, load.usedMin - load.capacityMin);
    for (const t of line) {
      const place = byId.get(t.id);
      if (!place) continue;
      const open = openDuring(place, weekday, t.startMin, t.leaveMin);
      if (open === false) h.closed.add(t.id);
      if ((place.category === 'thien-nhien' || place.category === 'buon-lang') && place.bestSlot !== 'toi' && open !== true) {
        if (t.leaveMin > sunsetOf(plan, day, place.lngLat) + DUSK_MIN) h.dark.add(t.id);
      }
      if (t.fixedMin !== undefined && t.arriveMin > t.fixedMin) h.late.set(t.id, t.arriveMin - t.fixedMin);
      if (t.sunsetMin !== undefined) h.seen.add(t.id);
      else if (isSunsetSpot(place)) {
        const sunsetMin = sunsetOf(plan, day, place.lngLat);
        if (t.startMin > sunsetMin) h.missedSunset.set(t.id, { slot: key, sunsetMin, startMin: t.startMin });
        else if (key.endsWith('-chieu') && t !== line.at(-1)) h.tooEarly.set(t.id, { slot: key, sunsetMin });
      }
    }
  }
  // Đã ngắm ở điểm trước rồi thì điểm sau là chỗ ăn tối, không phải lỡ hoàng hôn.
  if (h.seen.size) {
    h.missedSunset.clear();
    h.tooEarly.clear();
  }
  return h;
}

const has = (h: Health, id: string) => h.walk.some((w) => w.line.some((t) => t.id === id));
const inEvening = (h: Health, id: string) => h.walk.some((w) => w.key.endsWith('-toi') && w.line.some((t) => t.id === id));

/** `after` có sinh cảnh báo mới, hay làm cảnh báo cũ nặng thêm, so với `before` không. */
export function addsProblem(before: Health, after: Health): boolean {
  return (
    [...after.closed].some((id) => !before.closed.has(id)) ||
    [...after.over].some(([k, min]) => min > (before.over.get(k) ?? 0)) ||
    [...after.late].some(([id, min]) => min > (before.late.get(id) ?? 0)) ||
    [...after.missedSunset.keys()].some((id) => !before.missedSunset.has(id)) ||
    [...after.tooEarly.keys()].some((id) => !before.tooEarly.has(id)) ||
    // Đang được ngắm hoàng hôn thì không đổi thành ngồi đó lúc khác (bỏ hẳn điểm thì được). Riêng bữa tối thì nhường
    // được lúc ngắm cho một điểm buổi chiều.
    [...before.seen].some((id) => !after.seen.has(id) && has(after, id) && !(after.seen.size && inEvening(after, id))) ||
    [...after.dark].some((id) => !before.dark.has(id)) ||
    // Ngày đã lái quá nhiều thì không thêm phút nào.
    (after.drive >= LONG_DRIVE_MIN && after.drive > before.drive)
  );
}

export function daySummary(plan: Plan, day: DayNumber, ctx: PlanContext): DaySummary {
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  let driveMin = 0;
  let playMin = 0;
  let endMin: number | null = null;
  let home = 0;
  let priced = false;
  const people = plan.people ?? DEFAULT_PEOPLE;
  const cost = { from: 0, to: 0, missing: [] as string[] };
  for (const { load, line } of walkDay(plan, day, ctx)) {
    for (const leg of load.legs) driveMin += leg.minutes;
    if (load.home) home = load.home.minutes;
    for (const t of line) {
      endMin = t.leaveMin;
      const place = byId.get(t.id);
      if (!place || place.category === 'luu-tru') continue;
      playMin += t.leaveMin - t.startMin;
      const costs = placeCosts(place)?.map((def) => groupCost(def, people));
      if (!costs || costs.includes(null)) cost.missing.push(place.id);
      if (!costs) continue;
      priced = true;
      for (const c of costs) {
        cost.from += c?.[0] ?? 0;
        cost.to += c?.[1] ?? 0;
      }
    }
  }
  cost.from = splitMoney(cost.from, people);
  cost.to = splitMoney(cost.to, people);
  return { driveMin, playMin, cost: priced ? cost : null, endMin: endMin === null ? null : endMin + home };
}

/** Buổi khác để dời tới: cùng ngày trước. Điểm xếp cuối buổi (`addBeforeSunset`) phải mở trọn và không sinh cảnh báo mới. */
function fixSlot(plan: Plan, slot: SlotKey, place: Place, ctx: PlanContext): SlotKey | undefined {
  const day = dayOf(slot);
  const others = activeSlotKeys(plan.days).filter((k) => k !== slot);
  const ordered = [...others.filter((k) => dayOf(k) === day), ...others.filter((k) => dayOf(k) !== day)];
  return ordered.find((key) => {
    if (place.startsAt && !key.endsWith('-sang')) return false;
    // Buổi trưa để ăn, như luật gợi ý: không dời bảo tàng hay thác vào giờ cơm. Quán chỉ dời tới bữa nó bán.
    const meal = key.split('-')[1] as Slot;
    if ((meal === 'trua' || place.category === 'an-uong') && !servesMeal(place, meal)) return false;
    const next = addBeforeSunset(plan, place.id, key, ctx.places);
    const target = dayOf(key);
    const after = dayHealth(next, target, ctx);
    const here = after.walk.find((w) => w.key === key)!;
    const t = here.line.find((x) => x.id === place.id)!;
    if (openDuring(place, weekdayOf(next, target), t.startMin, t.leaveMin) !== true || here.load.overloaded) return false;
    if (addsProblem(dayHealth(plan, target, ctx), after)) return false;
    return target === day || !addsProblem(dayHealth(plan, day, ctx), dayHealth(next, day, ctx));
  });
}

/** Điểm mà bỏ riêng nó là hết quá giờ, mất ít nhất: hạng thấp trước, rồi thời gian chơi ngắn. */
function dropCandidate(plan: Plan, slot: SlotKey, health: Health, ctx: PlanContext): string | undefined {
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  const here = (plan.slots[slot] ?? []).flatMap((id) => byId.get(id) ?? []);
  const meals = here.filter((p) => servesMeal(p, slot.split('-')[1] as Slot));
  const rank = { 'lan-sau': 0, them: 1, 'goi-y': 2 };
  return here
    // Bỏ chỗ ngủ hay lúc ngắm hoàng hôn không phải cách cho kịp giờ.
    .filter((p) => p.category !== 'luu-tru' && !health.seen.has(p.id) && !ctx.liked?.has(p.id) && !(meals.length === 1 && meals[0].id === p.id))
    .sort((a, b) => rank[a.tier] - rank[b.tier] || a.durationMin - b.durationMin || a.id.localeCompare(b.id))
    .find((p) => {
      const after = dayHealth(removeFromPlan(plan, p.id), dayOf(slot), ctx);
      return !after.over.has(slot) && !addsProblem(health, after);
    })?.id;
}

/** Vì sao không mở trọn: chưa mở, đã đóng, hay đóng giữa chừng. */
function closedTimes(place: Place, weekday: number | null, start: number): { closedAllDay: boolean } & ClosedTimes {
  const on = (day: number) => {
    const at = openAt(place, day, start);
    if (at.state === 'mo') return { closedAllDay: false, closesAt: at.until };
    if (at.state !== 'dong' || at.closedAllDay) return { closedAllDay: true };
    if (at.opensAt !== undefined) return { closedAllDay: false, opensAt: at.opensAt };
    const since = closedSince(place, day, start);
    return { closedAllDay: false, ...(since !== undefined && { closedSince: since }) };
  };
  if (weekday !== null) return on(weekday);
  // Chưa chọn ngày: chỉ nói giờ khi những ngày có mở đều cho cùng một câu trả lời.
  const open = [0, 1, 2, 3, 4, 5, 6].map(on).filter((x) => !x.closedAllDay);
  if (!open.length) return { closedAllDay: true };
  const same = open.every((x) => JSON.stringify(x) === JSON.stringify(open[0]));
  return same ? open[0] : { closedAllDay: false };
}

/** Xếp theo buổi, rồi cảnh báo lái nhiều của cả ngày. */
export function dayWarnings(plan: Plan, day: DayNumber, ctx: PlanContext): DayWarning[] {
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  const health = dayHealth(plan, day, ctx);
  const weekday = weekdayOf(plan, day);
  const warnings: DayWarning[] = [];
  for (const { key, line } of health.walk) {
    for (const t of line) {
      if (!health.closed.has(t.id)) continue;
      const place = byId.get(t.id)!;
      const fix = fixSlot(plan, key, place, ctx);
      warnings.push({
        kind: 'dong-cua',
        placeId: t.id,
        slot: key,
        ...closedTimes(place, weekday, t.startMin),
        ...(fix && { fix }),
      });
    }
    const overMin = health.over.get(key);
    if (overMin) {
      const dropId = dropCandidate(plan, key, health, ctx);
      warnings.push({ kind: 'qua-gio', slot: key, overMin, minor: overMin < MINOR_OVER_MIN, ...(dropId && { dropId }) });
    }
    for (const t of line) {
      const missed = health.missedSunset.get(t.id);
      if (missed?.slot === key) warnings.push({ kind: 'mat-hoang-hon', placeId: t.id, ...missed });
      const early = health.tooEarly.get(t.id);
      if (early?.slot === key) warnings.push({ kind: 'som-hoang-hon', placeId: t.id, ...early });
    }
  }
  if (health.drive >= LONG_DRIVE_MIN) warnings.push({ kind: 'lai-nhieu', driveMin: health.drive });
  return warnings;
}
