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
  type SlotLoad,
} from './itinerary';

/**
 * Giờ bắt đầu sớm nhất ở điểm đầu buổi trưa, chiều, tối, phút từ 0h: 11:00, 13:30, 18:00. Đây là giờ tới, không
 * phải giờ xuất phát: đường đi nằm trước mốc. Buổi sáng tính từ giờ xuất phát của ngày.
 */
export const SLOT_START: Record<Exclude<Slot, 'sang'>, number> = { trua: 660, chieu: 810, toi: 1080 };

/**
 * Mốc hết buổi, phút từ 0h: 11:30, 13:30, 18:00, 21:30. Còn ở lại (hay còn trên đường về, nếu là buổi cuối ngày)
 * sau mốc này mới là quá giờ. Buổi chiều kéo tới đúng lúc bữa tối bắt đầu.
 */
export const SLOT_END: Record<Slot, number> = { sang: 690, trua: SLOT_START.chieu, chieu: SLOT_START.toi, toi: 1290 };

export interface TimelineEntry {
  id: string;
  arriveMin: number;
  /** Bắt đầu chơi: bằng giờ đến, trừ khi phải chờ tour. */
  startMin: number;
  leaveMin: number;
  driveMin: number;
  fixedMin?: number;
}

/** Một buổi trên dòng thời gian thật của ngày. */
export interface DaySlot {
  key: SlotKey;
  /** Giờ sớm nhất buổi có thể bắt đầu: buổi trước kéo quá giờ thì đợi nó xong, không chồng lên nhau. */
  startMin: number;
  line: TimelineEntry[];
  load: SlotLoad;
}

/**
 * Đi hết một ngày theo đồng hồ, tới buổi `until`. Mọi nơi hỏi giờ hay hỏi "còn bao lâu, quá bao lâu" đều đi qua
 * đây, nên lái vào buổi tính từ lúc rảnh thật của buổi trước: ăn trưa xong 12:00, lái 1 giờ 20 thì 13:30 vẫn kịp.
 */
export function daySlots(
  plan: Plan,
  day: DayNumber,
  places: Place[],
  drive: (a: string, b: string) => number,
  until: Slot = 'toi',
): DaySlot[] {
  // Đường về tính vào buổi cuối cùng có điểm của ngày, không phải buổi cuối trên lý thuyết.
  const lastOfDay = activeSlotKeys(plan.days).filter((k) => k.startsWith(`${day}-`) && plan.slots[k]?.length).pop();
  // Chưa đi đâu thì rảnh từ đầu; buổi trống không chiếm giờ.
  let free = 0;
  return SLOTS.slice(0, SLOTS.indexOf(until) + 1).map((slot): DaySlot => {
    const key = `${day}-${slot}` as SlotKey;
    if (slot === 'sang') free = plan.dayStart?.[day] ?? DEFAULT_DAY_START;
    const startMin = slot === 'sang' ? free : Math.max(SLOT_START[slot], free);
    const capacityMin = Math.max(0, SLOT_END[slot] - startMin);
    if (!plan.slots[key]?.length) {
      // Sáng không đi đâu thì các buổi sau bắt đầu đúng mốc của chúng.
      if (slot === 'sang') free = 0;
      return { key, startMin, line: [], load: { startMin, usedMin: 0, capacityMin, overloaded: false, legs: [] } };
    }

    const { stops, legs, end, to } = slotRoute(plan, key, places, drive);
    const line = stops.map(({ id, driveMin, durationMin, waitMin, fixedMin }, i): TimelineEntry => {
      const arriveMin = arrivalAt(slot, i === 0, free, driveMin);
      const from = arriveMin + waitMin;
      free = from + durationMin;
      return { id, arriveMin, startMin: from, leaveMin: free, driveMin, ...(fixedMin !== undefined && { fixedMin }) };
    });
    const home = key === lastOfDay && end !== to ? { from: end, to, minutes: drive(end, to) } : undefined;
    if (home) legs.push(home);
    const usedMin = free + (home?.minutes ?? 0) - startMin;
    return { key, startMin, line, load: { startMin, usedMin, capacityMin, overloaded: usedMin > capacityMin, legs, ...(home && { home }) } };
  });
}

const slotAt = (plan: Plan, key: SlotKey, places: Place[], drive: (a: string, b: string) => number): DaySlot =>
  daySlots(plan, Number(key[0]) as DayNumber, places, drive, key.split('-')[1] as Slot).at(-1)!;

/** Giờ sớm nhất một buổi có thể bắt đầu. */
export const slotStart = (plan: Plan, key: SlotKey, places: Place[], drive: (a: string, b: string) => number): number =>
  slotAt(plan, key, places, drive).startMin;

/** Buổi đã dùng bao lâu, còn hay quá bao lâu, tính theo giờ thật. */
export const slotLoad = (plan: Plan, key: SlotKey, places: Place[], drive: (a: string, b: string) => number): SlotLoad =>
  slotAt(plan, key, places, drive).load;

export const slotTimeline = (plan: Plan, key: SlotKey, places: Place[], drive: (a: string, b: string) => number): TimelineEntry[] =>
  slotAt(plan, key, places, drive).line;

/**
 * Giờ tới một điểm khi rời điểm trước lúc `free`. Điểm đầu buổi trưa, chiều, tối không bắt đầu trước mốc của
 * buổi; muốn biết phải đi muộn nhất lúc nào thì lấy giờ tới trừ thời gian lái.
 */
export function arrivalAt(slot: Slot, first: boolean, free: number, driveMin: number): number {
  return first && slot !== 'sang' ? Math.max(SLOT_START[slot], free + driveMin) : free + driveMin;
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
