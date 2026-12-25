/** Màn "Hôm nay": đang ở đâu trong lịch, điểm kế, giờ nên đi, trễ bao nhiêu. Giờ là phút từ 0h của ngày đang đi. */
import type { Slot } from '../data/types';
import { daySummary, weekdayOf, type PlanContext } from './daySummary';
import { isCustom, removeFromPlan, type DayNumber, type Plan, type SlotKey } from './itinerary';
import { openAt, type OpenState } from './openHours';
import { arrivalAt, slotTimeline } from './timeline';
import { addDays, daysBetween, parseDate, toISO, tripDays } from './tripDate';

/**
 * Khoá bộ nhớ `dl-hom-nay-v1`. Nơi đang ở chỉ đến từ thao tác của người dùng, không bao giờ từ đồng hồ một mình.
 * `leftAt`: phút rời đi (bấm Chỉ đường, hoặc đánh dấu xong). `to`: điểm đang đi tới. `at`: điểm đã bấm "Đã tới".
 * `from`: điểm được đánh dấu xong bởi lần bấm Chỉ đường đó, để "Chưa đi" trả lại.
 */
export interface TodayLog { date: string; done: string[]; leftAt?: number; to?: string; at?: string; from?: string }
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
  if (typeof o.leftAt === 'number' && Number.isFinite(o.leftAt)) log.leftAt = o.leftAt;
  for (const key of ['to', 'at', 'from'] as const) {
    const id = o[key];
    if (typeof id === 'string') log[key] = id;
  }
  return log;
}

const plus = (done: string[], id: string) => (done.includes(id) ? done : [...done, id]);
const minus = (done: string[], id?: string) => done.filter((x) => x !== id);

export const markDone = (log: TodayLog, id: string, now: number): TodayLog => ({ date: log.date, done: plus(log.done, id), leftAt: now });

/** "Chưa đi": bỏ chuyến đang chạy và trả lại điểm mà lần bấm đó đánh dấu xong. */
export const cancelTrip = ({ date, done, from }: TodayLog): TodayLog => ({ date, done: minus(done, from), ...(from && { at: from }) });

/** Hoàn tác "Đã xong": lại đang ở đúng điểm đó. */
export const undoDone = (log: TodayLog, id: string): TodayLog =>
  id === log.from && log.to ? cancelTrip(log) : { date: log.date, done: minus(log.done, id), at: id };

/** "Đã tới": đang ở điểm này, coi như tới đúng lúc bấm. */
export const arrived = ({ date, done }: TodayLog, id: string, now: number, driveMin: number): TodayLog =>
  ({ date, done, at: id, leftAt: now - driveMin });

/** Bấm sớm hơn giờ nên đi quá chừng này thì chỉ là xem đường. */
const EARLY_DEPART = 30;
/** Quá giờ dự kiến tới chừng này mà không bấm gì thì coi như đã tới. */
const ASSUME_AFTER = 20;
/** "Chưa tới": còn chừng này phút nữa. */
const NOT_YET = 10;

export const notYet = (log: TodayLog, now: number, driveMin: number): TodayLog => ({ ...log, leftAt: now + NOT_YET - driveMin });

/**
 * Bấm Chỉ đường: đang ở điểm nào thì xong điểm đó, rồi ghi đang đi tới điểm kế. Đang trên đường mà bấm lại
 * là mở lại bản đồ; riêng chặng đầu thì tính giờ rời lại từ đây.
 */
export function departFor(log: TodayLog, state: Extract<TodayState, { phase: 'dang-di' }>, now: number): TodayLog {
  const { stops, currentIndex, nextIndex, nowMin, leaveByMin, onRoadEta } = state;
  if (onRoadEta !== null) return stops.some((s) => s.done) ? log : { ...log, leftAt: now };
  const here = currentIndex === null ? null : stops[currentIndex];
  const next = nextIndex === null ? null : stops[nextIndex];
  // Hết điểm thì "giờ nên đi" là lúc chơi xong điểm đang ở.
  const leave = next ? leaveByMin! : here ? here.projectedStartMin + here.leaveMin - here.startMin : null;
  if (leave === null || nowMin < leave - EARLY_DEPART) return log;
  const done = here ? plus(log.done, here.id) : log.done;
  return { date: log.date, done, ...(here && { from: here.id }), ...(next && { to: next.id }), leftAt: now };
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
      lateMin: number;
      /** Điểm kế lúc tới nơi; null khi không có điểm kế hoặc là mục riêng. */
      nextOpen: OpenState | null;
      /** Giờ về tới Buôn Ma Thuột theo lịch. */
      homeMin: number | null;
      tomorrow?: { day: DayNumber; leaveMin: number; firstId: string };
      /** Bỏ điểm này thì điểm `rescues` kịp giờ, sớm được `dropGainMin` phút. Ưu tiên cứu được điểm kế. */
      dropToCatchUp?: string;
      rescues?: string;
      dropGainMin?: number;
    };

/**
 * Trước giờ này vẫn có thể là ngày hôm trước: điểm cuối hôm đó chưa xong, và lịch hôm đó về muộn từ LATE_END
 * hoặc đã đánh dấu xong vài điểm.
 */
const NIGHT_END = 240;
const LATE_END = 1380;
const DROP_FROM = 30;
/** Trễ từ mức này trở xuống coi như đúng giờ. */
const ON_TIME = 5;

interface Entry { id: string; slot: SlotKey; arriveMin: number; startMin: number; leaveMin: number; driveMin: number; fixedMin?: number; first: boolean }

function entries(plan: Plan, day: DayNumber, ctx: PlanContext): Entry[] {
  return (['sang', 'trua', 'chieu', 'toi'] as Slot[]).flatMap((slot) => {
    const key = `${day}-${slot}` as SlotKey;
    if (!(key in plan.slots)) return [];
    return slotTimeline(plan, key, ctx.places, ctx.drive).map((t, i) => ({ ...t, slot: key, first: i === 0 }));
  });
}

interface Where {
  current: number | null;
  next: number | null;
  arrive: number | null;
  eta: number | null;
  inferred: boolean;
  missed: number[];
  projected: number[];
}

/** Đi tiếp theo đúng phép tính của lịch (`arrivalAt`), tour chờ đúng giờ. */
function project(list: Entry[], log: Progress, now: number): Where {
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
  const todo = road !== null ? [road, ...open.filter((i) => i > road)] : open.filter((i) => i > anchor);
  const missed = open.filter((i) => i < anchor);

  // Giờ rảnh chân để đi tiếp.
  let free = now;
  if (current !== null) {
    const e = list[current];
    if (leftAt !== undefined) projected[current] = Math.max(e.startMin, leftAt + e.driveMin);
    free = Math.max(now, projected[current] + (e.leaveMin - e.startMin));
  }
  const untouched = current === null && road === null && !log.done.length;
  let arrive: number | null = null;
  for (const i of todo) {
    const e = list[i];
    const slot = e.slot.split('-')[1] as Slot;
    // Đang trên đường thì tính từ lúc rời, nhưng không tới trước bây giờ. Chưa đi đâu thì không đi sớm hơn lịch.
    if (i === road) free = Math.max(leftAt!, now - e.driveMin);
    else if (untouched && i === todo[0]) free = Math.max(now, e.arriveMin - e.driveMin);
    const at = arrivalAt(slot, e.first, free, e.driveMin);
    arrive ??= at;
    projected[i] = Math.max(at, e.fixedMin ?? 0);
    free = projected[i] + (e.leaveMin - e.startMin);
  }
  return { current, next: todo[0] ?? null, arrive, eta: road === null ? null : eta, inferred, missed, projected };
}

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

export function todayState(plan: Plan, now: { date: string; min: number }, log: Progress, ctx: PlanContext): TodayState {
  const start = parseDate(plan.startDate);
  const date = parseDate(now.date);
  if (!start || !date) return { phase: 'chua-chon-ngay' };
  return stateAt(plan, dayAt(plan, start, date, now.min, log, ctx), log, ctx);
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

/** Xem thử một ngày, giờ giả định là lúc xuất phát. */
export function previewState(plan: Plan, day: DayNumber, ctx: PlanContext) {
  const first = entries(plan, day, ctx)[0];
  return dayState(plan, day, first ? first.arriveMin - first.driveMin : 0, { done: [] }, ctx);
}

function dayState(
  plan: Plan,
  day: DayNumber,
  min: number,
  log: Progress,
  ctx: PlanContext,
): Extract<TodayState, { phase: 'dang-di' }> {
  const days = tripDays(plan);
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
  }));

  const next = at.next === null ? null : stops[at.next];
  const lateMin = next ? Math.max(0, next.projectedStartMin - next.startMin) : 0;
  const place = next && !isCustom(plan, next.id) ? ctx.places.find((p) => p.id === next.id) : undefined;
  const tomorrowDay = days[days.indexOf(day) + 1];
  const first = tomorrowDay ? entries(plan, tomorrowDay, ctx)[0] : undefined;

  return {
    phase: 'dang-di',
    day,
    stops,
    nowMin: min,
    onRoadEta: at.eta,
    inferred: at.inferred,
    missed: at.missed,
    currentIndex: at.current,
    nextIndex: at.next,
    leaveByMin: next ? next.startMin - next.driveMin : null,
    arriveMin: at.arrive,
    lateMin,
    nextOpen: place ? openAt(place, weekdayOf(plan, day), at.arrive!) : null,
    homeMin: daySummary(plan, day, ctx).endMin,
    ...(first && { tomorrow: { day: tomorrowDay, leaveMin: first.arriveMin - first.driveMin, firstId: first.id } }),
    ...(lateMin >= DROP_FROM && catchUp(plan, day, ctx, list, at, log, min, lateMin)),
  };
}

/** Điểm mà bỏ riêng nó là điểm sau nó kịp giờ: ưu tiên bỏ chính điểm kế, rồi hạng thấp, rồi chơi ngắn. */
function catchUp(
  plan: Plan,
  day: DayNumber,
  ctx: PlanContext,
  list: Entry[],
  at: Where,
  log: Progress,
  now: number,
  lateMin: number,
): { dropToCatchUp: string; rescues: string; dropGainMin: number } | undefined {
  const done = new Set(log.done);
  const rank = { 'lan-sau': 0, them: 1, 'goi-y': 2 };
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  const options = list.flatMap((e, i) => {
    const place = byId.get(e.id);
    if (i < at.next! || done.has(e.id) || !place || ctx.liked?.has(e.id)) return [];
    if (place.category === 'an-uong' || e.slot.endsWith('-trua')) return [];
    const following = list.findIndex((x, j) => j > i && !done.has(x.id));
    if (following < 0) return [];
    const target = list[following];
    const before = at.projected[following] - target.startMin;
    const shorter = entries(removeFromPlan(plan, e.id), day, ctx);
    const k = shorter.findIndex((x) => x.id === target.id);
    const late = project(shorter, log, now).projected[k] - target.startMin;
    if (late > ON_TIME || (i !== at.next && before <= ON_TIME)) return [];
    const gain = (i === at.next ? lateMin : before) - Math.max(0, late);
    // Bỏ chính điểm kế thì cứu được điểm kế mới.
    return [{ id: e.id, rescues: target.id, later: i !== at.next, gain, rank: rank[place.tier], duration: place.durationMin, i }];
  });
  const best = options.sort((a, b) => Number(a.later) - Number(b.later) || a.rank - b.rank || a.duration - b.duration || a.i - b.i)[0];
  return best && { dropToCatchUp: best.id, rescues: best.rescues, dropGainMin: best.gain };
}
