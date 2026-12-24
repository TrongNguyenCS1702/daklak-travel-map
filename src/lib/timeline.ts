import type { Place, Slot } from '../data/types';
import { activeSlotKeys, isCustom, slotRoute, type Plan, type SlotKey } from './itinerary';

/** Giờ bắt đầu mỗi buổi, tính bằng phút từ 0h: 7:30, 13:30, 18:00. */
const SLOT_START: Record<Slot, number> = { sang: 450, chieu: 810, toi: 1080 };

export interface TimelineEntry { id: string; arriveMin: number; leaveMin: number; driveMin: number }

export function slotTimeline(
  plan: Plan,
  key: SlotKey,
  places: Place[],
  drive: (a: string, b: string) => number,
): TimelineEntry[] {
  let clock = SLOT_START[key.split('-')[1] as Slot];
  return slotRoute(plan, key, places, drive).stops.map(({ id, driveMin, durationMin }) => {
    const arriveMin = clock + driveMin;
    clock = arriveMin + durationMin;
    return { id, arriveMin, leaveMin: clock, driveMin };
  });
}

export function fmtClock(min: number): string {
  const inDay = min % 1440;
  return `${Math.floor(inDay / 60)}:${String(inDay % 60).padStart(2, '0')}`;
}

/** Các địa điểm của một ngày theo thứ tự đi, đánh số từ 1; mục riêng không có trên bản đồ. */
export function dayStops(plan: Plan, day: number): { id: string; order: number }[] {
  return activeSlotKeys(plan.days)
    .filter((k) => k.startsWith(`${day}-`))
    .flatMap((k) => plan.slots[k] ?? [])
    .filter((id) => !isCustom(plan, id))
    .map((id, i) => ({ id, order: i + 1 }));
}
