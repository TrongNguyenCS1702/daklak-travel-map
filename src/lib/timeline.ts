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
import { openAt, openDuring, type OpenState } from './openHours';
import { isSunsetSpot, sunsetOf } from './sunset';
import { dayDate } from './tripDate';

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
  /** Không bắt đầu trước giờ này: giờ tour, hay lúc ngồi xuống để còn ngắm hoàng hôn. */
  fixedMin?: number;
  /** Đang ngồi ở điểm hoàng hôn lúc mặt trời lặn. */
  sunsetMin?: number;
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
  const spots = new Map(places.filter(isSunsetSpot).map((p) => [p.id, p]));
  const weekday = dayDate(plan, day)?.getDay() ?? null;
  // Chưa đi đâu thì rảnh từ đầu; buổi trống không chiếm giờ. `plain` là giờ rảnh nếu không nán lại chờ hoàng hôn:
  // nán lại là cố ý, nên không tính là quá giờ.
  let free = 0;
  let plain = 0;
  return SLOTS.slice(0, SLOTS.indexOf(until) + 1).map((slot): DaySlot => {
    const key = `${day}-${slot}` as SlotKey;
    if (slot === 'sang') plain = free = plan.dayStart?.[day] ?? DEFAULT_DAY_START;
    const startMin = slot === 'sang' ? free : Math.max(SLOT_START[slot], free);
    const capacityMin = Math.max(0, SLOT_END[slot] - startMin);
    if (!plan.slots[key]?.length) {
      // Sáng không đi đâu thì các buổi sau bắt đầu đúng mốc của chúng.
      if (slot === 'sang') plain = free = 0;
      return { key, startMin, line: [], load: { startMin, usedMin: 0, capacityMin, overloaded: false, legs: [] } };
    }

    const { stops, legs, end, to } = slotRoute(plan, key, places, drive);
    const plainStart = slot === 'sang' ? plain : Math.max(SLOT_START[slot], plain);
    let held = false;
    const line = stops.map(({ id, driveMin, durationMin, waitMin, fixedMin }, i): TimelineEntry => {
      const arriveMin = arrivalAt(slot, i === 0, free, driveMin);
      const from = arriveMin + waitMin;
      const entry: TimelineEntry = { id, arriveMin, startMin: from, leaveMin: from + durationMin, driveMin, ...(fixedMin !== undefined && { fixedMin }) };
      plain = arrivalAt(slot, i === 0, plain, driveMin) + waitMin + durationMin;
      const spot = spots.get(id);
      if (spot) {
        const sunsetMin = sunsetOf(plan, day, spot.lngLat);
        const early = slot === 'toi' && i === 0 && !plan.slots[`${day}-chieu`]?.some((x) => spots.has(x));
        const stay = early
          ? eveningStay(entry, free + driveMin, sunsetMin)
          : slot === 'chieu' && i === stops.length - 1 && afternoonStay(entry, i === 0, sunsetMin, openAt(spot, weekday, sunsetMin));
        if (stay && openDuring(spot, weekday, stay.startMin, stay.leaveMin) !== false) {
          Object.assign(entry, stay);
          if (early) plain = entry.leaveMin;
        }
        if (entry.startMin <= sunsetMin && sunsetMin <= entry.leaveMin) entry.sunsetMin = sunsetMin;
        // Tới sớm phải chờ hay tới thong thả trước lúc lặn thì là cố ý ngồi lại; tới sát giờ là chiều xếp quá dày.
        held = slot === 'chieu' && i === stops.length - 1 && entry.sunsetMin !== undefined && entry.arriveMin <= sunsetMin - BEFORE_SUNSET;
      }
      free = entry.leaveMin;
      return entry;
    });
    const home = key === lastOfDay && end !== to ? { from: end, to, minutes: drive(end, to) } : undefined;
    if (home) legs.push(home);
    const back = home?.minutes ?? 0;
    const load = (from: number, leave: number) => ({ startMin: from, usedMin: leave + back - from, capacityMin: Math.max(0, SLOT_END[slot] - from) });
    // Cuối chiều ngắm hoàng hôn thì khoảng chờ vẫn là giờ trống: chen thêm điểm trước đó được.
    const x = held ? load(plainStart, plain) : load(Math.min(startMin, line[0].arriveMin), free);
    // Trễ chỉ vì nán lại ngắm hoàng hôn thì là vừa đủ giờ, không phải quá giờ.
    const excused = held || (free > plain && plain + back - plainStart <= Math.max(0, SLOT_END[slot] - plainStart));
    if (excused) x.usedMin = Math.min(x.usedMin, x.capacityMin);
    return { key, startMin, line, load: { ...x, overloaded: x.usedMin > x.capacityMin, legs, ...(home && { home }) } };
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

/** Ngắm hoàng hôn: ngồi xuống trước lúc lặn chừng này, và ở thêm chừng này sau khi lặn. */
const BEFORE_SUNSET = 30;
const AFTER_SUNSET = 10;
/** Tới sớm hơn chừng này phút thì khuyên rời điểm trước muộn lại. */
const LONG_WAIT = 30;

type Stay = Pick<TimelineEntry, 'startMin' | 'leaveMin'> & Partial<TimelineEntry>;

/**
 * Điểm hoàng hôn cuối buổi chiều mà tới sớm: ngồi muộn lại cho hết giờ đúng lúc vừa lặn xong, không quá giờ đóng cửa.
 * Đứng đầu buổi thì cứ đi muộn hơn, khỏi phải tới sớm rồi chờ. Đã phủ lúc lặn, hay tới nơi đã lặn, thì thôi.
 */
function afternoonStay(t: TimelineEntry, first: boolean, sunsetMin: number, at: OpenState): Stay | null {
  const leaveMin = at.state === 'mo' ? Math.min(sunsetMin + AFTER_SUNSET, at.until) : sunsetMin + AFTER_SUNSET;
  const startMin = leaveMin - (t.leaveMin - t.startMin);
  return startMin > t.arriveMin ? { startMin, leaveMin, fixedMin: startMin, ...(first && { arriveMin: startMin }) } : null;
}

/** Chiều không có điểm hoàng hôn nào thì điểm hoàng hôn đầu buổi tối mở màn trước 18:00, kịp lúc lặn. `canArrive`: tới sớm nhất được. */
function eveningStay(t: TimelineEntry, canArrive: number, sunsetMin: number): Stay | null {
  const startMin = Math.max(canArrive, sunsetMin - BEFORE_SUNSET);
  if (startMin > sunsetMin || startMin >= t.startMin) return null;
  const leaveMin = Math.max(startMin + t.leaveMin - t.startMin, sunsetMin + AFTER_SUNSET);
  return { arriveMin: startMin, startMin, leaveMin, fixedMin: startMin };
}

/** Giờ chỉ tính được cho chuyến sáng; chuyến chiều phải tự hỏi. */
export const tourNote = (startsAt: string): string =>
  `Giờ ở đây chỉ tính cho tour sáng ${startsAt.replace(/^0/, '')}; muốn đi tour chiều thì hỏi khi đặt.`;

/** Câu về giờ của một mục: lúc mặt trời lặn, hay tour đang chờ, đã trễ, xếp nhầm buổi. */
export function startNote(
  place: Place | undefined,
  key: SlotKey,
  t: TimelineEntry,
): { text: string; warn: boolean } | null {
  if (t.sunsetMin !== undefined) {
    const wait = t.startMin - t.arriveMin;
    // Chờ lâu thì nên nán ở điểm trước, đúng giờ rời mà màn Hôm nay nhắc.
    const lead = wait > LONG_WAIT ? `rời điểm trước lúc ${fmtClock(t.startMin - t.driveMin)} là vừa, ` : wait > 0 ? `đến ${fmtClock(t.arriveMin)}, ` : '';
    return { text: `${lead}${fmtClock(t.sunsetMin)} mặt trời lặn`, warn: false };
  }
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
