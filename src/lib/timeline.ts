import { SLOTS, type Place, type Slot } from '../data/types';
import { fmtMinutes } from './format';
import {
  activeSlotKeys,
  DEFAULT_DAY_START,
  isCustom,
  slotRoute,
  type DayNumber,
  type Plan,
  type SlotKey,
} from './itinerary';

/**
 * Giờ bắt đầu sớm nhất ở điểm đầu buổi trưa, chiều, tối, phút từ 0h: 11:00, 13:30, 18:00. Đây là giờ tới, không
 * phải giờ xuất phát: đường đi nằm trước mốc. Buổi sáng tính từ giờ xuất phát của ngày.
 */
export const SLOT_START: Record<Exclude<Slot, 'sang'>, number> = { trua: 660, chieu: 810, toi: 1080 };

export interface TimelineEntry {
  id: string;
  arriveMin: number;
  /** Bắt đầu chơi: bằng giờ đến, trừ khi phải chờ tour. */
  startMin: number;
  leaveMin: number;
  driveMin: number;
  fixedMin?: number;
}

/** Giờ rảnh để đi tiếp khi vào một buổi: buổi sáng là giờ xuất phát, buổi sau là lúc rời điểm liền trước (0 nếu chưa đi đâu). */
function freeBefore(plan: Plan, key: SlotKey, places: Place[], drive: (a: string, b: string) => number): number {
  const [day, slot] = key.split('-') as [string, Slot];
  if (slot === 'sang') return plan.dayStart?.[Number(day) as DayNumber] ?? DEFAULT_DAY_START;
  // Buổi trước nữa vẫn tính: buổi trống không chiếm giờ.
  for (const earlier of SLOTS.slice(0, SLOTS.indexOf(slot)).reverse()) {
    const last = slotTimeline(plan, `${day}-${earlier}` as SlotKey, places, drive).at(-1);
    if (last) return last.leaveMin;
  }
  return 0;
}

/** Giờ sớm nhất một buổi có thể bắt đầu: buổi trước kéo quá giờ thì buổi sau đợi nó xong, không chồng lên nhau. */
export function slotStart(
  plan: Plan,
  key: SlotKey,
  places: Place[],
  drive: (a: string, b: string) => number,
): number {
  const slot = key.split('-')[1] as Slot;
  const free = freeBefore(plan, key, places, drive);
  return slot === 'sang' ? free : Math.max(SLOT_START[slot], free);
}

/**
 * Giờ tới một điểm khi rời điểm trước lúc `free`. Điểm đầu buổi trưa, chiều, tối không bắt đầu trước mốc của
 * buổi; muốn biết phải đi muộn nhất lúc nào thì lấy giờ tới trừ thời gian lái.
 */
export function arrivalAt(slot: Slot, first: boolean, free: number, driveMin: number): number {
  return first && slot !== 'sang' ? Math.max(SLOT_START[slot], free + driveMin) : free + driveMin;
}

export function slotTimeline(
  plan: Plan,
  key: SlotKey,
  places: Place[],
  drive: (a: string, b: string) => number,
): TimelineEntry[] {
  const slot = key.split('-')[1] as Slot;
  let clock = freeBefore(plan, key, places, drive);
  return slotRoute(plan, key, places, drive).stops.map(({ id, driveMin, durationMin, waitMin, fixedMin }, i) => {
    const arriveMin = arrivalAt(slot, i === 0, clock, driveMin);
    const startMin = arriveMin + waitMin;
    clock = startMin + durationMin;
    return { id, arriveMin, startMin, leaveMin: clock, driveMin, ...(fixedMin !== undefined && { fixedMin }) };
  });
}

/** Giờ chỉ tính được cho chuyến sáng; chuyến chiều phải tự hỏi. */
export const tourNote = (startsAt: string): string =>
  `Giờ ở đây chỉ tính cho tour sáng ${startsAt.replace(/^0/, '')}; muốn đi tour chiều thì hỏi khi đặt.`;

/** Câu về giờ tour của một mục: đang chờ, đã trễ, hay xếp nhầm buổi. */
export function startNote(
  place: Place | undefined,
  key: SlotKey,
  t: TimelineEntry,
): { text: string; warn: boolean } | null {
  if (!place?.startsAt) return null;
  if (t.fixedMin === undefined) {
    if (key.endsWith('-chieu') && place.afternoonAt) {
      return { text: `Tour chiều bắt đầu ${place.afternoonAt.replace(/^0/, '')}, gọi hỏi còn suất.`, warn: false };
    }
    return key.endsWith('-sang') ? null : { text: tourNote(place.startsAt), warn: true };
  }
  if (t.arriveMin > t.fixedMin) return { text: `Tour bắt đầu ${fmtClock(t.fixedMin)}, đến ${fmtClock(t.arriveMin)} là trễ`, warn: true };
  if (t.arriveMin === t.fixedMin) return null;
  return { text: `đến ${fmtClock(t.arriveMin)}, chờ ${fmtMinutes(t.fixedMin - t.arriveMin)}`, warn: false };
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
