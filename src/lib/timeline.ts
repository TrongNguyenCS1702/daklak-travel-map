import type { Place, Slot } from '../data/types';
import {
  activeSlotKeys,
  DEFAULT_DAY_START,
  isCustom,
  slotRoute,
  type DayNumber,
  type Plan,
  type SlotKey,
} from './itinerary';

/** Giờ bắt đầu buổi chiều và tối, phút từ 0h: 13:30, 18:00. Buổi sáng theo giờ xuất phát của ngày. */
const SLOT_START = { chieu: 810, toi: 1080 };

export interface TimelineEntry { id: string; arriveMin: number; leaveMin: number; driveMin: number }

export function slotTimeline(
  plan: Plan,
  key: SlotKey,
  places: Place[],
  drive: (a: string, b: string) => number,
): TimelineEntry[] {
  const [day, slot] = key.split('-') as [string, Slot];
  let clock: number;
  if (slot === 'sang') {
    clock = plan.dayStart?.[Number(day) as DayNumber] ?? DEFAULT_DAY_START;
  } else if (slot === 'chieu') {
    // Buổi sáng kéo quá giờ thì buổi chiều bắt đầu lúc sáng xong.
    const morning = slotTimeline(plan, `${day}-sang` as SlotKey, places, drive);
    clock = Math.max(SLOT_START.chieu, morning.at(-1)?.leaveMin ?? 0);
  } else {
    clock = SLOT_START.toi;
  }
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
