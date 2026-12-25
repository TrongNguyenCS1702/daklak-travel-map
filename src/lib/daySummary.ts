/** Tóm tắt và cảnh báo của một ngày. Phần đo ngày (`dayHealth`) dùng chung cho gợi ý và sắp lại. */
import { BMT_ORIGIN, type Place } from '../data/types';
import {
  activeSlotKeys,
  addToSlot,
  removeFromPlan,
  slotLoad,
  type DayNumber,
  type Plan,
  type SlotKey,
  type SlotLoad,
} from './itinerary';
import { sunTimes } from './sun';
import { openAt, openDuring } from './openHours';
import { slotTimeline, type TimelineEntry } from './timeline';
import { dayDate } from './tripDate';

export interface PlanContext { places: Place[]; drive: (a: string, b: string) => number; liked?: ReadonlySet<string> }
export interface DaySummary {
  driveMin: number;
  playMin: number;
  /** Vé và ăn của một người; `missing` là id các điểm chưa có giá. */
  cost: { from: number; to: number; missing: string[] } | null;
  /** Giờ về tới Buôn Ma Thuột. */
  endMin: number | null;
}
export type DayWarning =
  /** Không mở trọn lúc ở đó. Không `closedAllDay`, không `opensAt`: đóng cửa trước khi rời đi. */
  | { kind: 'dong-cua'; placeId: string; slot: SlotKey; opensAt?: number; closedAllDay: boolean; fix?: SlotKey }
  | { kind: 'qua-gio'; slot: SlotKey; overMin: number; minor: boolean; dropId?: string }
  | { kind: 'lai-nhieu'; driveMin: number }
  | { kind: 'mat-hoang-hon'; placeId: string; slot: SlotKey; sunsetMin: number; startMin: number };

const LONG_DRIVE_MIN = 240;
const MINOR_OVER_MIN = 15;

export const dayOf = (key: SlotKey): DayNumber => Number(key[0]) as DayNumber;
export const dayKeys = (plan: Plan, day: DayNumber): SlotKey[] => activeSlotKeys(plan.days).filter((k) => dayOf(k) === day);
export const weekdayOf = (plan: Plan, day: DayNumber): number | null => dayDate(plan, day)?.getDay() ?? null;

/** Giờ mặt trời lặn ở một điểm; chưa chọn ngày đi thì lấy giữa tháng 1, mùa của chuyến. */
export function sunsetOf(plan: Plan, day: DayNumber, lngLat: [number, number]): number {
  const date = dayDate(plan, day);
  const ymd = date ? { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() } : { y: 2027, m: 1, d: 15 };
  return sunTimes(ymd, lngLat).setMin;
}

export interface SlotWalk { key: SlotKey; load: SlotLoad; line: TimelineEntry[] }

export function walkDay(plan: Plan, day: DayNumber, ctx: PlanContext): SlotWalk[] {
  return dayKeys(plan, day).map((key) => ({
    key,
    load: slotLoad(plan, key, ctx.places, ctx.drive),
    line: slotTimeline(plan, key, ctx.places, ctx.drive),
  }));
}

export interface Health {
  drive: number;
  walk: SlotWalk[];
  /** Điểm không mở trọn lúc ở đó. */
  closed: Set<string>;
  over: Map<SlotKey, number>;
  /** Phút trễ tour giờ cố định. */
  late: Map<string, number>;
  missedSunset: Map<string, { slot: SlotKey; sunsetMin: number; startMin: number }>;
}

export function dayHealth(plan: Plan, day: DayNumber, ctx: PlanContext): Health {
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  const weekday = weekdayOf(plan, day);
  const h: Health = { drive: 0, walk: walkDay(plan, day, ctx), closed: new Set(), over: new Map(), late: new Map(), missedSunset: new Map() };
  for (const { key, load, line } of h.walk) {
    for (const leg of load.legs) h.drive += leg.minutes;
    if (load.overloaded) h.over.set(key, load.usedMin - load.capacityMin);
    for (const t of line) {
      const place = byId.get(t.id);
      if (!place) continue;
      if (openDuring(place, weekday, t.startMin, t.leaveMin) === false) h.closed.add(t.id);
      if (t.fixedMin !== undefined && t.arriveMin > t.fixedMin) h.late.set(t.id, t.arriveMin - t.fixedMin);
      // Chỉ những điểm hẹn ngắm hoàng hôn: hợp hoàng hôn và nên đi chiều hoặc tối.
      if (place.goodFor?.includes('hoang-hon') && (place.bestSlot === 'chieu' || place.bestSlot === 'toi')) {
        const sunsetMin = sunsetOf(plan, day, place.lngLat);
        if (t.startMin > sunsetMin) h.missedSunset.set(t.id, { slot: key, sunsetMin, startMin: t.startMin });
      }
    }
  }
  return h;
}

/** `after` có sinh cảnh báo mới, hay làm cảnh báo cũ nặng thêm, so với `before` không. */
export function addsProblem(before: Health, after: Health): boolean {
  return (
    [...after.closed].some((id) => !before.closed.has(id)) ||
    [...after.over].some(([k, min]) => min > (before.over.get(k) ?? 0)) ||
    [...after.late].some(([id, min]) => min > (before.late.get(id) ?? 0)) ||
    [...after.missedSunset.keys()].some((id) => !before.missedSunset.has(id)) ||
    (after.drive >= LONG_DRIVE_MIN && before.drive < LONG_DRIVE_MIN)
  );
}

export function daySummary(plan: Plan, day: DayNumber, ctx: PlanContext): DaySummary {
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  let driveMin = 0;
  let playMin = 0;
  let endMin: number | null = null;
  let home = 0;
  let priced = false;
  const cost = { from: 0, to: 0, missing: [] as string[] };
  for (const { load, line } of walkDay(plan, day, ctx)) {
    for (const leg of load.legs) {
      driveMin += leg.minutes;
      if (leg.to === BMT_ORIGIN.id) home = leg.minutes;
    }
    for (const t of line) {
      endMin = t.leaveMin;
      const place = byId.get(t.id);
      if (!place || place.category === 'luu-tru') continue;
      playMin += t.leaveMin - t.startMin;
      const from = place.priceFrom ?? place.priceTo ?? (place.goodFor?.includes('mien-phi') ? 0 : undefined);
      if (from === undefined) {
        cost.missing.push(place.id);
        continue;
      }
      priced = true;
      cost.from += from;
      cost.to += place.priceTo ?? from;
    }
  }
  return { driveMin, playMin, cost: priced ? cost : null, endMin: endMin === null ? null : endMin + home };
}

/** Buổi khác để dời tới: cùng ngày trước. Điểm xếp cuối buổi (`addToSlot`) phải mở trọn và không sinh cảnh báo mới. */
function fixSlot(plan: Plan, slot: SlotKey, place: Place, ctx: PlanContext): SlotKey | undefined {
  const day = dayOf(slot);
  const others = activeSlotKeys(plan.days).filter((k) => k !== slot);
  const ordered = [...others.filter((k) => dayOf(k) === day), ...others.filter((k) => dayOf(k) !== day)];
  return ordered.find((key) => {
    if (place.startsAt && !key.endsWith('-sang')) return false;
    // Buổi trưa để ăn, như luật gợi ý: không dời bảo tàng hay thác vào giờ cơm.
    if (key.endsWith('-trua') && place.category !== 'an-uong' && !place.meals?.includes('trua')) return false;
    const next = addToSlot(plan, place.id, key);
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
  const meals = here.filter((p) => p.category === 'an-uong');
  const rank = { 'lan-sau': 0, them: 1, 'goi-y': 2 };
  return here
    .filter((p) => !ctx.liked?.has(p.id) && !(meals.length === 1 && meals[0].id === p.id))
    .sort((a, b) => rank[a.tier] - rank[b.tier] || a.durationMin - b.durationMin || a.id.localeCompare(b.id))
    .find((p) => {
      const after = dayHealth(removeFromPlan(plan, p.id), dayOf(slot), ctx);
      return !after.over.has(slot) && !addsProblem(health, after);
    })?.id;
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
      const at = openAt(place, weekday, t.startMin);
      const fix = fixSlot(plan, key, place, ctx);
      warnings.push({
        kind: 'dong-cua',
        placeId: t.id,
        slot: key,
        ...(at.state === 'dong' && at.opensAt !== undefined && { opensAt: at.opensAt }),
        closedAllDay: at.state === 'dong' && at.closedAllDay,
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
    }
  }
  if (health.drive >= LONG_DRIVE_MIN) warnings.push({ kind: 'lai-nhieu', driveMin: health.drive });
  return warnings;
}
