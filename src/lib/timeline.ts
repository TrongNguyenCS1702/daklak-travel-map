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

/** Giờ một buổi bắt đầu: buổi trước kéo quá giờ thì buổi sau đợi nó xong, không chồng lên nhau. */
export function slotStart(
  plan: Plan,
  key: SlotKey,
  places: Place[],
  drive: (a: string, b: string) => number,
): number {
  const [day, slot] = key.split('-') as [string, Slot];
  if (slot === 'sang') return plan.dayStart?.[Number(day) as DayNumber] ?? DEFAULT_DAY_START;
  const before = `${day}-${slot === 'toi' ? 'chieu' : 'sang'}` as SlotKey;
  const last = slotTimeline(plan, before, places, drive).at(-1);
  // Buổi chiều trống thì buổi tối còn phải đợi buổi sáng.
  const free = last?.leaveMin ?? (slot === 'toi' ? slotStart(plan, before, places, drive) : 0);
  return Math.max(SLOT_START[slot], free);
}

export function slotTimeline(
  plan: Plan,
  key: SlotKey,
  places: Place[],
  drive: (a: string, b: string) => number,
): TimelineEntry[] {
  let clock = slotStart(plan, key, places, drive);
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
