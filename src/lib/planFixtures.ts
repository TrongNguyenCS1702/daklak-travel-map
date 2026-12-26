/** Dữ liệu dựng tay cho test của bộ não lịch; không file nào của giao diện nhập file này. */
import type { Place } from '../data/types';
import type { PlanContext } from './daySummary';
import { todayNow, type TodayLog, type TodayState } from './today';
import { addDays, parseDate, toISO } from './tripDate';
import { activeSlotKeys, emptyPlan, type DayLength, type Plan, type SlotKey } from './itinerary';

export const mk = (id: string, patch: Partial<Place> = {}): Place => ({
  id,
  name: id,
  category: 'thien-nhien',
  tier: 'them',
  cluster: 'trung-tam',
  lngLat: [108.04, 12.67],
  durationMin: 60,
  bestSlot: 'bat-ky',
  why: '',
  tips: [],
  photos: [],
  sources: [],
  verifiedAt: '2026-12-26',
  ...patch,
});

/** Bảng phút lái đối xứng, khoá "a b"; cặp không ghi là `other`. */
export const driveOf =
  (table: Record<string, number>, other = 10) =>
  (a: string, b: string): number =>
    a === b ? 0 : (table[`${a} ${b}`] ?? table[`${b} ${a}`] ?? other);

export const planOf = (slots: Plan['slots'], days: DayLength = 2, patch: Partial<Plan> = {}): Plan => ({
  ...emptyPlan(days),
  slots: { ...emptyPlan(days).slots, ...slots },
  ...patch,
});

/** Số giả ngẫu nhiên có hạt giống, để test tính chất chạy lại y nguyên. */
export function seeded(seed: number): () => number {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

/** Lịch ngẫu nhiên: mỗi buổi 0 tới `perSlot` điểm, không trùng. */
export function randomPlan(rand: () => number, ids: string[], days: DayLength, perSlot: number, startDate?: string): Plan {
  const pool = [...ids];
  const slots: Partial<Record<SlotKey, string[]>> = {};
  for (const k of activeSlotKeys(days)) {
    const n = Math.floor(rand() * (perSlot + 1));
    slots[k] = Array.from({ length: n }, () => pool.splice(Math.floor(rand() * pool.length), 1)[0]).filter(Boolean);
  }
  return planOf(slots, days, startDate ? { startDate } : {});
}

/** Trạng thái màn Hôm nay từ một nhật ký không ghi ngày: rạng sáng thì coi là nhật ký hôm trước. */
export function todayState(plan: Plan, now: { date: string; min: number }, log: Partial<TodayLog>, ctx: PlanContext): TodayState {
  const yesterday = toISO(addDays(parseDate(now.date)!, -1));
  return todayNow(plan, now, { date: now.min < 240 ? yesterday : now.date, done: [], ...log }, ctx).state;
}
