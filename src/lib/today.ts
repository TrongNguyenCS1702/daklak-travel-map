/** Màn "Hôm nay": đang ở đâu trong lịch, điểm kế, giờ nên đi, trễ bao nhiêu. Giờ là phút từ 0h của ngày đang đi. */
import type { Slot } from '../data/types';
import { daySummary, weekdayOf, type PlanContext } from './daySummary';
import { dayEnds, isCustom, removeFromPlan, type DayNumber, type Plan, type SlotKey } from './itinerary';
import { closedSince, openAt, type OpenState } from './openHours';
import { arrivalAt, slotTimeline } from './timeline';
import { addDays, daysBetween, parseDate, toISO, tripDays } from './tripDate';

/**
 * Khoá bộ nhớ `dl-hom-nay-v1`. Nơi đang ở chỉ đến từ thao tác của người dùng, không bao giờ từ đồng hồ một mình.
 * `leftAt`: phút rời đi (bấm Chỉ đường, hoặc đánh dấu xong). `to`: điểm đang đi tới. `at`: điểm đã bấm "Đã tới".
 * `from`: điểm được đánh dấu xong bởi lần bấm Chỉ đường đó, để "Chưa đi" trả lại; `was`: `leftAt` lúc còn ở đó.
 */
export interface TodayLog {
  date: string; done: string[]; leftAt?: number; to?: string; at?: string; from?: string; was?: number
  /** Đã trả lời "Bạn đang ở đâu?": không hỏi lại hôm đó. */
  hoi?: true;
  /** Điểm đã qua theo câu trả lời đó; không ai nói là đã ghé. */
  qua?: string[];
}
type Progress = Omit<TodayLog, 'date'>;

function parseLog(raw: unknown): Partial<Record<keyof TodayLog, unknown>> {
  if (typeof raw !== 'string') return raw ?? {};
  try {
    return JSON.parse(raw) ?? {};
  } catch {
    return {};
  }
}

/** Đọc bộ nhớ (chuỗi JSON hoặc đã giải); hỏng hay của ngày khác thì bắt đầu lại. */
export function readTodayLog(raw: unknown, today: string): TodayLog {
  const o = parseLog(raw);
  if (o.date !== today || !Array.isArray(o.done)) return { date: today, done: [] };
  const done = [...new Set(o.done.filter((id): id is string => typeof id === 'string'))];
  const log: TodayLog = { date: today, done };
  for (const key of ['leftAt', 'was'] as const) {
    const min = o[key];
    if (typeof min === 'number' && Number.isFinite(min)) log[key] = min;
  }
  for (const key of ['to', 'at', 'from'] as const) {
    const id = o[key];
    if (typeof id === 'string') log[key] = id;
  }
  if (o.hoi === true) log.hoi = true;
  if (Array.isArray(o.qua)) log.qua = o.qua.filter((id): id is string => typeof id === 'string');
  return log;
}

/** Những gì của câu trả lời "đang ở đâu" còn giữ sau mọi thao tác. */
const answered = ({ hoi, qua }: TodayLog): Pick<TodayLog, 'hoi' | 'qua'> => ({ ...(hoi && { hoi }), ...(qua && { qua }) });

/** "Chưa đi đâu cả". */
export const nowhereYet = ({ date }: TodayLog): TodayLog => ({ date, done: [], hoi: true });

/** Trả lời "đang ở" hay "đang trên đường tới" điểm `id`; `order` là các điểm trong ngày theo thứ tự đi. */
export function placedAt(log: TodayLog, order: string[], id: string): TodayLog {
  return { ...nowhereYet(log), qua: order.slice(0, order.indexOf(id)), at: id };
}
export function headingTo(log: TodayLog, order: string[], id: string, now: number): TodayLog {
  return { ...nowhereYet(log), qua: order.slice(0, order.indexOf(id)), to: id, leftAt: now };
}

const plus = (done: string[], id: string) => (done.includes(id) ? done : [...done, id]);
const minus = (done: string[], id?: string) => done.filter((x) => x !== id);

export const markDone = (log: TodayLog, id: string, now: number): TodayLog =>
  ({ ...answered(log), date: log.date, done: plus(log.done, id), leftAt: now });

/** "Chưa đi": bỏ chuyến đang chạy, trả lại điểm mà lần bấm đó đánh dấu xong cùng giờ đã tới đó. */
export const cancelTrip = (log: TodayLog): TodayLog => {
  const { date, done, from, was } = log;
  return {
  ...answered(log),
  date,
  done: minus(done, from),
  ...(from && { at: from, ...(was !== undefined && { leftAt: was }) }),
  };
};

/** Hoàn tác "Đã xong": lại đang ở đúng điểm đó. */
export const undoDone = (log: TodayLog, id: string): TodayLog =>
  id === log.from && log.to ? cancelTrip(log) : { ...answered(log), date: log.date, done: minus(log.done, id), at: id };

/** "Đã tới": đang ở điểm này, coi như tới đúng lúc bấm. */
export const arrived = (log: TodayLog, id: string, now: number, driveMin: number): TodayLog =>
  ({ ...answered(log), date: log.date, done: log.done, at: id, leftAt: now - driveMin });

/** Đầu ngày, chưa đi đâu: bấm sớm hơn giờ nên đi quá chừng này thì chỉ là xem đường. */
const EARLY_DEPART = 30;
/** Quá giờ dự kiến tới chừng này mà không bấm gì thì coi như đã tới. */
const ASSUME_AFTER = 20;
/** "Chưa tới": còn chừng này phút nữa. */
const NOT_YET = 10;

export const notYet = (log: TodayLog, now: number, driveMin: number): TodayLog =>
  ({ ...log, leftAt: now + NOT_YET - driveMin });

/**
 * Bấm Chỉ đường: đang ở điểm nào thì xong điểm đó, rồi ghi đang đi tới điểm kế. Đang trên đường mà bấm lại
 * là mở lại bản đồ; riêng chặng đầu thì tính giờ rời lại từ đây.
 */
export function departFor(log: TodayLog, state: Extract<TodayState, { phase: 'dang-di' }>, now: number): TodayLog {
  const { stops, currentIndex, nextIndex, nowMin, leaveByMin, onRoadEta } = state;
  if (onRoadEta !== null) return log.done.length ? log : { ...log, leftAt: now };
  const here = currentIndex === null ? null : stops[currentIndex];
  const next = nextIndex === null ? null : stops[nextIndex];
  // Đã ở đâu đó thì đi sớm mấy cũng là đi: chơi xong sớm là chuyện thường.
  if (!here && (!next || (!log.done.length && nowMin < leaveByMin! - EARLY_DEPART))) return log;
  const done = here ? plus(log.done, here.id) : log.done;
  // Chỉ suy ra là đã tới thì không giữ giờ tới: chưa ai báo.
  const back = here && { from: here.id, ...(!state.inferred && log.leftAt !== undefined && { was: log.leftAt }) };
  return { ...answered(log), date: log.date, done, ...back, ...(next && { to: next.id }), leftAt: now };
}

export interface TodayStop {
  id: string;
  slot: SlotKey;
  /** Giờ theo lịch. */
  startMin: number;
  leaveMin: number;
  driveMin: number;
  done: boolean;
  /** Giờ bắt đầu tính lại từ giờ hiện tại; điểm đã xong hoặc đang ở giữ giờ theo lịch (đang ở mà biết lúc tới thì theo giờ đó). */
  projectedStartMin: number;
  /** Lịch có ngồi ngắm hoàng hôn ở đây: lúc mặt trời lặn. */
  sunsetMin?: number;
}
/** Bỏ điểm `dropToCatchUp` thì điểm `rescues` kịp giờ (hoặc kịp giờ mở cửa), sớm được `dropGainMin` phút. */
export interface Drop {
  dropToCatchUp: string;
  rescues: string;
  dropGainMin: number;
  savesFromClosing?: true;
  /** Khi cứu khỏi giờ đóng cửa: giờ `rescues` đóng, hoặc giờ tour chạy. */
  closesAt?: number;
  tour?: true;
}
export interface ShortStay {
  /** Tới trễ so với giờ theo lịch của điểm này. */
  lateBy: number;
  /** Còn ở được chừng này thì vẫn rời đúng giờ. */
  left: number;
  stayMin: number;
  /** Ở đủ `stayMin` thì tới điểm kế lúc này. */
  fullArrive: number;
  /** Còn quá ít để ở: bỏ điểm nào để vẫn chơi đủ. */
  drop?: Drop;
}
export type TodayState =
  | { phase: 'chua-chon-ngay' }
  | { phase: 'chua-toi'; daysLeft: number }
  | { phase: 'da-xong' }
  | {
      phase: 'dang-di';
      day: DayNumber;
      stops: TodayStop[];
      /** Giờ hiện tại theo ngày đang đi: sau nửa đêm thì quá 1440. */
      nowMin: number;
      /** Đang trên đường: giờ tới nơi tính từ lúc rời, có thể đã qua mà chưa bấm gì. Không thì null. */
      onRoadEta: number | null;
      /** Chưa bấm "Đã tới" mà coi như đã tới vì quá giờ đã lâu. */
      inferred: boolean;
      /** Điểm chưa xong nằm trước nơi đang ở. */
      missed: number[];
      /** Điểm đã tới mà chưa đánh dấu xong. */
      currentIndex: number | null;
      /** Điểm cần đi tới tiếp theo; null là hết điểm trong ngày. */
      nextIndex: number | null;
      /** Giờ nên rời đi để tới điểm kế đúng lịch: giờ bắt đầu trừ thời gian lái. */
      leaveByMin: number | null;
      /** Giờ tới điểm kế nếu đi ngay khi có thể. */
      arriveMin: number | null;
      /** Chưa đi mà giờ vào chơi điểm kế phải chờ tới lúc mở cửa: giờ mở đó. */
      opensAt?: number;
      lateMin: number;
      /** Điểm kế lúc tới nơi; null khi không có điểm kế hoặc là mục riêng. */
      nextOpen: OpenState | null;
      /** Chưa lên đường: đang đứng ở `from`; còn đang chơi thì xong lúc `finishMin` (giờ tới cộng giờ chơi). */
      idle?: { from: string; finishMin?: number };
      /** Đi tiếp thì không kịp một tour chạy đúng giờ. */
      tourMissed?: { id: string; at: number };
      /** Chưa bấm gì mà đã trễ nhiều: hỏi đang ở đâu. Điểm của hôm nay, điểm hợp giờ nhất đứng đầu. */
      ask?: string[];
      /** Sáng đi từ đâu, tối về đâu: `bmt` hay id chỗ lưu trú. */
      from: string;
      to: string;
      /** Giờ về tới `to` theo lịch. */
      homeMin: number | null;
      tomorrow?: { day: DayNumber; leaveMin: number; firstId: string };
      /** Tới trễ nên ở điểm này được ít hơn dự tính, mà chưa tới giờ rời. */
      shortStay?: ShortStay;
    } & Partial<Drop>;

/**
 * Trước giờ này vẫn có thể là ngày hôm trước: điểm cuối hôm đó chưa xong, và lịch hôm đó về muộn từ LATE_END
 * hoặc đã đánh dấu xong vài điểm.
 */
const NIGHT_END = 240;
const LATE_END = 1380;
const DROP_FROM = 45;
/** Ở bị hụt từ chừng này thì nói ra; còn ở được dưới chừng này thì coi như không kịp ở. */
const SHORT_BY = 15;
/** Trễ từ mức này trở xuống coi như đúng giờ. */
const ON_TIME = 5;
/** Chưa bấm gì mà trễ giờ rời đầu tiên từ chừng này thì hỏi đang ở đâu. */
const ASK_LATE = 60;

/**
 * `shift`: giờ đã lùi so với lịch vì phải chờ mở cửa (ở đây hoặc ở điểm trước); `waits`: chính điểm này phải chờ.
 */
interface Entry { id: string; slot: SlotKey; arriveMin: number; startMin: number; leaveMin: number; driveMin: number; fixedMin?: number; sunsetMin?: number; first: boolean; shift: number; waits?: true; tour?: true }

/** Giờ nên rời đi để tới `e`; chờ giờ mở cửa thì tròn xuống 5 phút. */
const leaveFor = ({ startMin, driveMin, waits }: Entry) =>
  waits ? Math.floor((startMin - driveMin) / 5) * 5 : startMin - driveMin;

/** Giờ tới `e` khi rảnh từ `free`; điểm hoàng hôn mở màn buổi tối thì không phải đợi tới 18:00. */
const arriveAt = (e: Entry, free: number): number =>
  e.sunsetMin !== undefined && e.fixedMin !== undefined && e.slot.endsWith('-toi') ? free + e.driveMin : arrivalAt(e.slot.split('-')[1] as Slot, e.first, free, e.driveMin);

function entries(plan: Plan, day: DayNumber, ctx: PlanContext): Entry[] {
  const list: Entry[] = (['sang', 'trua', 'chieu', 'toi'] as Slot[]).flatMap((slot) => {
    const key = `${day}-${slot}` as SlotKey;
    if (!(key in plan.slots)) return [];
    return slotTimeline(plan, key, ctx.places, ctx.drive).map((t, i) => ({ ...t, slot: key, first: i === 0, shift: 0 }));
  });
  // Lùi giờ điểm phải chờ mở cửa, rồi đẩy các điểm sau theo; khoảng trống trong lịch đỡ bớt.
  let delay = 0;
  const moved: Entry[] = [];
  for (const e of list) {
    const prev = moved.at(-1);
    const place = isCustom(plan, e.id) ? undefined : ctx.places.find((p) => p.id === e.id);
    // Tour chạy đúng giờ: không đợi ai, và điểm sau nó cũng không bị đẩy.
    if (place?.startsAt && e.fixedMin !== undefined) {
      delay = 0;
      moved.push({ ...e, tour: true });
      continue;
    }
    const slot = e.slot.split('-')[1] as Slot;
    // Tour đã chuyển sang chiều cũng chạy đúng giờ.
    if (place?.afternoonAt && slot === 'chieu') {
      const [h, m] = place.afternoonAt.split(':').map(Number);
      const at = h * 60 + m;
      const startMin = Math.max(e.startMin, at);
      delay = 0;
      moved.push({ ...e, tour: true, fixedMin: at, startMin, leaveMin: e.leaveMin + startMin - e.startMin });
      continue;
    }
    const pushed = prev && delay ? Math.min(delay, Math.max(0, arriveAt(e, prev.leaveMin) - e.startMin)) : 0;
    const open = place && openAt(place, weekdayOf(plan, day), e.startMin + pushed);
    const opensAt = open?.state === 'dong' ? open.opensAt : undefined;
    const shift = opensAt === undefined ? pushed : opensAt - e.startMin;
    delay = shift;
    const later = { shift, arriveMin: e.startMin + shift, startMin: e.startMin + shift, leaveMin: e.leaveMin + shift };
    moved.push(!shift ? e : { ...e, ...later, ...(opensAt !== undefined && { waits: true, fixedMin: opensAt }) });
  }
  return moved;
}

interface Where {
  current: number | null;
  next: number | null;
  arrive: number | null;
  eta: number | null;
  inferred: boolean;
  missed: number[];
  projected: number[];
  /** Lúc tới điểm đang ở, nếu biết. */
  arrivedAt?: number;
}

/**
 * Đi tiếp theo đúng phép tính của lịch (`arrivalAt`), tour chờ đúng giờ. Đang ở một điểm thì coi như rời đúng
 * giờ nên rời (đã quá thì ngay bây giờ); `fullStay` thì ở đủ thời lượng rồi mới đi.
 */
function project(list: Entry[], log: Progress, now: number, fullStay = false): Where {
  const done = new Set(log.done);
  const projected = list.map((e) => e.startMin);
  const open = list.map((_, i) => i).filter((i) => !done.has(list[i].id));
  // Id không còn trong ngày, hoặc đã xong, thì coi như không biết.
  const find = (id: string | undefined) => open.find((i) => list[i].id === id) ?? null;
  const { leftAt } = log;

  let current = find(log.at);
  const target = current === null ? find(log.to) : null;
  const eta = target !== null && leftAt !== undefined ? leftAt + list[target].driveMin : null;
  const inferred = eta !== null && now >= eta + ASSUME_AFTER;
  if (inferred) current = target;
  const road = inferred || eta === null ? null : target;

  // Chỗ đã đi tới: nơi đang ở, không thì điểm vừa đánh dấu xong.
  const passed = [...log.done].reverse().map((id) => list.findIndex((e) => e.id === id)).find((i) => i >= 0) ?? -1;
  const anchor = current ?? road ?? passed;
  // Chỉ mới đánh dấu xong (chưa ở hay tới đâu): điểm trước đó chưa hết khung giờ thì vẫn đi được, vì lịch có thể đã xếp lại.
  const behind = (i: number) => i < anchor && (current !== null || road !== null || list[i].leaveMin <= now);
  const missed = open.filter(behind);
  const todo = road !== null ? [road, ...open.filter((i) => i > road)] : open.filter((i) => i !== current && !behind(i));

  // Giờ rảnh chân để đi tiếp.
  let free = now;
  let arrivedAt: number | undefined;
  if (current !== null) {
    const e = list[current];
    if (leftAt !== undefined) {
      arrivedAt = leftAt + e.driveMin;
      projected[current] = Math.max(e.startMin, arrivedAt);
    }
    const ahead = todo.length ? list[todo[0]] : null;
    const leave = fullStay || !ahead ? projected[current] + (e.leaveMin - e.startMin) : leaveFor(ahead);
    free = Math.max(now, leave);
  }
  const untouched = current === null && road === null && !log.done.length;
  let arrive: number | null = null;
  for (const i of todo) {
    const e = list[i];
    // Đang trên đường thì tính từ lúc rời, nhưng không tới trước bây giờ. Chưa đi đâu thì không đi sớm hơn lịch.
    if (i === road) free = Math.max(leftAt!, now - e.driveMin);
    else if (untouched && i === todo[0]) free = Math.max(now, e.arriveMin - e.driveMin);
    const at = arriveAt(e, free);
    arrive ??= at;
    projected[i] = Math.max(at, e.fixedMin ?? 0);
    free = projected[i] + (e.leaveMin - e.startMin);
  }
  return { current, next: todo[0] ?? null, arrive, eta: road === null ? null : eta, inferred, missed, projected, arrivedAt };
}

/** Giờ theo lịch của từng điểm trong ngày, đúng như màn Hôm nay tính (đã lùi vì chờ mở cửa). */
export const startTimes = (plan: Plan, day: DayNumber, ctx: PlanContext): Map<string, number> =>
  new Map(entries(plan, day, ctx).map((e) => [e.id, e.startMin]));

/** Ngày thứ mấy của chuyến (0 là ngày đầu) và giờ tính theo ngày đó, sau khi xét chuyện qua nửa đêm. */
function dayAt(plan: Plan, start: Date, date: Date, min: number, log: Progress, ctx: PlanContext) {
  const done = new Set(log.done);
  const touched = (id: string) => done.has(id) || id === log.to || id === log.at;
  const offset = daysBetween(start, date);
  const yesterday = tripDays(plan)[offset - 1];
  if (min < NIGHT_END && yesterday) {
    const list = entries(plan, yesterday, ctx);
    const last = list.at(-1);
    const late = (daySummary(plan, yesterday, ctx).endMin ?? 0) >= LATE_END;
    if (last && !done.has(last.id) && (late || list.some((e) => touched(e.id)))) return { offset: offset - 1, min: min + 1440 };
  }
  return { offset, min };
}

function stateAt(plan: Plan, { offset, min }: { offset: number; min: number }, log: Progress, ctx: PlanContext): TodayState {
  if (offset < 0) return { phase: 'chua-toi', daysLeft: -offset };
  const day = tripDays(plan)[offset];
  if (!day) return { phase: 'da-xong' };
  // Giờ rời đi ghi sau nửa đêm theo đồng hồ: đưa về cùng thang với `min`.
  const { leftAt } = log;
  const left = min >= 1440 && leftAt !== undefined && leftAt < NIGHT_END ? { ...log, leftAt: leftAt + 1440 } : log;
  return dayState(plan, day, min, left, ctx);
}

/** Trạng thái của lúc này kèm đúng nhật ký của ngày đang đi (sau nửa đêm có thể là nhật ký hôm trước). */
export function todayNow(
  plan: Plan,
  now: { date: string; min: number },
  raw: unknown,
  ctx: PlanContext,
): { state: TodayState; log: TodayLog } {
  const start = parseDate(plan.startDate);
  const date = parseDate(now.date);
  const own = readTodayLog(raw, now.date);
  if (!start || !date) return { state: { phase: 'chua-chon-ngay' }, log: own };
  let at = { offset: daysBetween(start, date), min: now.min };
  let log = own;
  // Đã ghi nhật ký của hôm nay thì người dùng đã sang ngày mới.
  if (parseLog(raw).date !== now.date) {
    const prev = readTodayLog(raw, toISO(addDays(date, -1)));
    const night = dayAt(plan, start, date, now.min, prev, ctx);
    if (night.min >= 1440) [at, log] = [night, prev];
  }
  return { log, state: stateAt(plan, at, log, ctx) };
}

/**
 * Lịch được gửi: điểm hợp giờ `min` nhất theo lịch, giờ đúng như lịch. Không có nhật ký của người đi nên
 * không nói ai đang trễ.
 */
export function scheduledState(plan: Plan, day: DayNumber, min: number, ctx: PlanContext) {
  const list = entries(plan, day, ctx);
  const found = list.findIndex((e) => e.leaveMin > min);
  const i = found < 0 ? list.length - 1 : found;
  return dayState(plan, day, list[i] ? leaveFor(list[i]) : 0, { done: list.slice(0, Math.max(0, i)).map((e) => e.id) }, ctx);
}

/** Xem thử một ngày, giờ giả định là lúc xuất phát. */
export function previewState(plan: Plan, day: DayNumber, ctx: PlanContext) {
  const first = entries(plan, day, ctx)[0];
  return dayState(plan, day, first ? first.arriveMin - first.driveMin : 0, { done: [] }, ctx);
}

function dayState(
  plan: Plan,
  day: DayNumber,
  min: number,
  raw: Progress & Pick<TodayLog, 'hoi' | 'qua'>,
  ctx: PlanContext,
): Extract<TodayState, { phase: 'dang-di' }> {
  const days = tripDays(plan);
  // Điểm đã qua theo câu trả lời tính như đã xong: không đi tới, không nhắc "chưa ghé".
  const log: Progress = raw.qua ? { ...raw, done: [...raw.qua, ...raw.done] } : raw;
  const doneSet = new Set(log.done);
  const list = entries(plan, day, ctx);
  const at = project(list, log, min);
  const stops: TodayStop[] = list.map((e, i) => ({
    id: e.id,
    slot: e.slot,
    startMin: e.startMin,
    leaveMin: e.leaveMin,
    driveMin: e.driveMin,
    done: doneSet.has(e.id),
    projectedStartMin: at.projected[i],
    ...(e.sunsetMin !== undefined && { sunsetMin: e.sunsetMin }),
  }));

  const next = at.next === null ? null : stops[at.next];
  const ahead = at.next === null ? null : list[at.next];
  const waits = !!ahead?.waits && at.eta === null;
  // Chưa đi thì màn hình ghi giờ theo lịch nếu tới sớm hơn: giờ mở cửa cũng xét theo đúng giờ đó.
  const arrive = ahead && at.eta === null ? Math.max(at.arrive!, ahead.startMin) : at.arrive;
  const lateMin = next ? Math.max(0, next.projectedStartMin - next.startMin) : 0;
  const place = next && !isCustom(plan, next.id) ? ctx.places.find((p) => p.id === next.id) : undefined;
  const untouched = !raw.hoi && !log.done.length && !log.at && !log.to;
  const ask = untouched && list.length > 0 && min - leaveFor(list[0]) >= ASK_LATE;
  // Điểm hợp giờ nhất: điểm đầu tiên theo lịch chưa tới giờ rời, hết thì điểm cuối.
  const likely = ask ? (list.find((e) => e.leaveMin > min) ?? list[list.length - 1]).id : '';
  const tomorrowDay = days[days.indexOf(day) + 1];
  const first = tomorrowDay ? entries(plan, tomorrowDay, ctx)[0] : undefined;
  const tour = at.next === null ? undefined : list.find((e, i) => i >= at.next! && e.tour && !doneSet.has(e.id) && at.projected[i] > e.startMin);

  return {
    phase: 'dang-di',
    day,
    stops,
    ...(ask && { ask: [likely, ...list.map((e) => e.id).filter((id) => id !== likely)] }),
    ...dayEnds(plan, day, ctx.places),
    nowMin: min,
    onRoadEta: at.eta,
    inferred: at.inferred,
    missed: at.missed,
    currentIndex: at.current,
    nextIndex: at.next,
    leaveByMin: ahead ? leaveFor(ahead) : null,
    arriveMin: arrive,
    ...(waits && { opensAt: ahead.startMin }),
    lateMin,
    nextOpen: place ? openAt(place, weekdayOf(plan, day), arrive!) : null,
    // Điểm cuối bị lùi giờ thì về nhà cũng muộn theo.
    homeMin: list.length ? daySummary(plan, day, ctx).endMin! + list[list.length - 1].shift : daySummary(plan, day, ctx).endMin,
    ...(first && { tomorrow: { day: tomorrowDay, leaveMin: leaveFor(first), firstId: first.id } }),
    ...idleAt(list, at, log, min, (id, at) => {
      const place = ctx.places.find((p) => p.id === id);
      const open = place && openAt(place, weekdayOf(plan, day), at);
      return open?.state === 'dong' ? open.opensAt : undefined;
    }),
    ...(tour && { tourMissed: { id: tour.id, at: tour.fixedMin ?? tour.startMin } }),
    ...(next && catchUp(plan, day, ctx, list, at, log, min, lateMin)),
    ...shortStay(plan, day, ctx, list, at, log, min),
  };
}

function idleAt(
  list: Entry[],
  at: Where,
  log: Progress,
  now: number,
  opensAfter: (id: string, min: number) => number | undefined,
): { idle: { from: string; finishMin?: number } } | undefined {
  if (at.eta !== null) return;
  if (at.current === null) {
    const from = [...log.done].reverse().find((id) => list.some((e) => e.id === id));
    return from === undefined ? undefined : { idle: { from } };
  }
  const e = list[at.current];
  // Tới sớm hơn giờ tour hay giờ mở cửa thì chơi từ giờ đó.
  const begin =
    at.arrivedAt === undefined ? at.projected[at.current] : Math.max(at.arrivedAt, e.fixedMin ?? 0, opensAfter(e.id, at.arrivedAt) ?? 0);
  return { idle: { from: e.id, finishMin: Math.max(now, begin + e.leaveMin - e.startMin) } };
}

/** Đang ở một điểm mà tới trễ: còn ở được bao lâu, và ở đủ thì trễ tới đâu. */
function shortStay(
  plan: Plan,
  day: DayNumber,
  ctx: PlanContext,
  list: Entry[],
  at: Where,
  log: Progress,
  now: number,
): { shortStay: ShortStay } | undefined {
  // Chỉ suy ra là đã tới thì không nói chuyện tới trễ: chưa ai báo.
  if (at.current === null || at.next === null || at.arrivedAt === undefined || at.inferred) return;
  const here = list[at.current];
  const next = list[at.next];
  const leave = leaveFor(next);
  const stayMin = here.leaveMin - here.startMin;
  const window = leave - at.arrivedAt;
  const lateBy = at.arrivedAt - here.startMin;
  if (now >= leave || lateBy <= 0 || stayMin - window < SHORT_BY) return;
  const full = project(list, log, now, true);
  const drop = window < SHORT_BY ? catchUp(plan, day, ctx, list, full, log, now, full.projected[at.next] - next.startMin, true) : undefined;
  return {
    shortStay: { lateBy, left: leave - Math.max(now, at.arrivedAt), stayMin, fullArrive: full.arrive!, ...(drop && { drop }) },
  };
}

/**
 * Điểm nên bỏ, khi trễ từ DROP_FROM hoặc một điểm phía sau sẽ đóng cửa vì trễ: bỏ riêng nó là điểm sau kịp.
 * Hạng thấp trước, rồi chính điểm kế, rồi chơi ngắn. Đang lái tới đâu thì không bỏ chỗ đó, trừ khi nó đóng cửa.
 */
function catchUp(
  plan: Plan,
  day: DayNumber,
  ctx: PlanContext,
  list: Entry[],
  at: Where,
  log: Progress,
  now: number,
  lateMin: number,
  fullStay = false,
): Drop | undefined {
  const done = new Set(log.done);
  const rank = { 'lan-sau': 0, them: 1, 'goi-y': 2 };
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  const shut = (id: string, min: number) => {
    const place = byId.get(id);
    const open = place && openAt(place, weekdayOf(plan, day), min);
    return open?.state === 'dong' && open.opensAt === undefined;
  };
  const next = at.next!;
  /** Tới lúc `min` thì hỏng: nơi đã đóng cửa, hay tour đã chạy. */
  const lost = (e: Entry, min: number) => (e.tour ? min > e.startMin : shut(e.id, min));
  const closing = list.findIndex(
    (e, i) => i > next && !done.has(e.id) && lost(e, at.projected[i]) && (e.tour || !shut(e.id, e.startMin - e.shift)),
  );

  /** `saved`: điểm phải cứu khỏi giờ đóng cửa; không có thì cứu giờ của điểm liền sau chỗ bỏ. */
  const pick = (saved?: number): Drop | undefined => {
    const options = list.flatMap((e, i) => {
      const place = byId.get(e.id);
      if (i < next || done.has(e.id) || !place || ctx.liked?.has(e.id)) return [];
      if (place.category === 'an-uong' || place.category === 'luu-tru' || e.slot.endsWith('-trua')) return [];
      if (at.eta !== null && i === next && !lost(e, at.arrive!)) return [];
      // Còn kịp lúc mặt trời lặn thì trễ mấy cũng đáng tới.
      if (e.sunsetMin !== undefined && at.projected[i] <= e.sunsetMin) return [];
      const following = saved ?? list.findIndex((x, j) => j > i && !done.has(x.id));
      if (following <= i) return [];
      const target = list[following];
      const before = at.projected[following] - target.startMin;
      const shorter = entries(removeFromPlan(plan, e.id), day, ctx);
      const k = shorter.findIndex((x) => x.id === target.id);
      const after = project(shorter, log, now, fullStay).projected[k];
      const late = after - target.startMin;
      if (saved !== undefined ? lost(shorter[k], after) : late > ON_TIME || (i !== next && before <= ON_TIME)) return [];
      // Bỏ chính điểm kế thì cứu được điểm kế mới.
      const gain = saved !== undefined ? at.projected[following] - after : (i === next ? lateMin : before) - Math.max(0, late);
      return [{ id: e.id, rescues: target.id, later: i !== next, gain, rank: rank[place.tier], duration: place.durationMin, i }];
    });
    const best = options.sort((a, b) => a.rank - b.rank || Number(a.later) - Number(b.later) || a.duration - b.duration || a.i - b.i)[0];
    const why = saved !== undefined && {
      savesFromClosing: true as const,
      ...(list[saved].tour
        ? { tour: true as const, closesAt: list[saved].startMin }
        : { closesAt: closedSince(byId.get(list[saved].id)!, weekdayOf(plan, day) ?? 0, at.projected[saved]) }),
    };
    return best && { dropToCatchUp: best.id, rescues: best.rescues, dropGainMin: best.gain, ...why };
  };

  return (closing >= 0 ? pick(closing) : undefined) ?? (lateMin >= DROP_FROM ? pick() : undefined);
}
