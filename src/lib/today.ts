/** Màn "Hôm nay": đang ở đâu trong lịch, điểm kế, giờ nên đi, trễ bao nhiêu. Giờ là phút từ 0h của ngày đang đi. */
import type { Slot } from '../data/types';
import { daySummary, weekdayOf, type PlanContext } from './daySummary';
import { isCustom, removeFromPlan, type DayNumber, type Plan, type SlotKey } from './itinerary';
import { openAt, type OpenState } from './openHours';
import { arrivalAt, slotTimeline } from './timeline';
import { addDays, daysBetween, parseDate, toISO, tripDays } from './tripDate';

/** Khoá bộ nhớ `dl-hom-nay-v1`. `leftAt`: phút đánh dấu xong điểm vừa rồi, hoặc lúc bấm Chỉ đường. */
export interface TodayLog { date: string; done: string[]; leftAt?: number }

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
  return { date: today, done, ...(typeof o.leftAt === 'number' && Number.isFinite(o.leftAt) && { leftAt: o.leftAt }) };
}

export function markDone(log: TodayLog, id: string, now: number): TodayLog {
  return { date: log.date, done: log.done.includes(id) ? log.done : [...log.done, id], leftAt: now };
}

/** Bỏ đánh dấu; giờ rời đi không còn đúng nên bỏ theo. */
export function unmarkDone(log: TodayLog, id: string): TodayLog {
  return log.done.includes(id) ? { date: log.date, done: log.done.filter((x) => x !== id) } : log;
}
/** Giờ rảnh chân đã tính từ lúc bấm: xa giờ đi hơn chừng này thì coi là chỉ xem đường. */
const EARLY_DEPART = 30;

/**
 * Bấm Chỉ đường: đang ở điểm nào thì xong điểm đó. Chưa đánh dấu điểm nào thì chỉ ghi giờ rời, để biết đang
 * trên đường. Đang trên đường mà bấm lại thì giữ giờ rời cũ.
 */
export function departFor(log: TodayLog, state: Extract<TodayState, { phase: 'dang-di' }>, now: number): TodayLog {
  const { stops, currentIndex, nextIndex, nowMin, leaveByMin } = state;
  if (currentIndex !== null) return markDone(log, stops[currentIndex].id, now);
  if (log.leftAt !== undefined || nextIndex === null) return log;
  return stops.some((s) => s.done) || nowMin >= leaveByMin! - EARLY_DEPART ? { ...log, leftAt: now } : log;
}

/** "Đã tới" khi đang trên đường: coi như đã rời đủ lâu để tới nơi ngay lúc này. */
export const arrived = (log: TodayLog, now: number, driveMin: number): TodayLog => ({ ...log, leftAt: now - driveMin });

export interface TodayStop {
  id: string;
  slot: SlotKey;
  /** Giờ theo lịch. */
  startMin: number;
  leaveMin: number;
  driveMin: number;
  done: boolean;
  /** Giờ bắt đầu tính lại từ giờ hiện tại; điểm đã xong hoặc đang ở giữ giờ theo lịch (đang ở mà biết giờ rời điểm trước thì theo giờ đó). */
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
      /** Đang trên đường: giờ tới nơi tính từ lúc rời. Không thì null. */
      onRoadEta: number | null;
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

interface Where { current: number | null; next: number | null; arrive: number | null; projected: number[] }

/** Đi tiếp theo đúng phép tính của lịch (`arrivalAt`), tour chờ đúng giờ. */
function project(list: Entry[], done: ReadonlySet<string>, now: number, leftAt: number | undefined): Where {
  const projected = list.map((e) => e.startMin);
  const open = list.map((_, i) => i).filter((i) => !done.has(list[i].id));
  if (!open.length) return { current: null, next: null, arrive: null, projected };

  const head = list[open[0]];
  const started = list.some((e) => done.has(e.id));
  // Đã đi rồi mà không biết rời lúc nào thì không đoán là đã tới: đoán sai sẽ che mất chuyện đang trễ.
  const reached = leftAt !== undefined ? now >= leftAt + head.driveMin : !started && now >= head.startMin;
  const todo = reached ? open.slice(1) : open;

  if (reached && leftAt !== undefined) projected[open[0]] = Math.max(head.startMin, leftAt + head.driveMin);

  // Giờ rảnh chân để đi tiếp.
  const stay = projected[open[0]] + (head.leaveMin - head.startMin);
  let free = reached ? Math.max(now, stay) : (leftAt ?? now);
  let arrive: number | null = null;
  for (const i of todo) {
    const e = list[i];
    const slot = e.slot.split('-')[1] as Slot;
    // Chưa đi đâu thì không đi sớm hơn lịch.
    if (!started && leftAt === undefined && !reached && i === todo[0]) free = Math.max(free, e.arriveMin - e.driveMin);
    const at = arrivalAt(slot, e.first, free, e.driveMin);
    arrive ??= at;
    projected[i] = Math.max(at, e.fixedMin ?? 0);
    free = projected[i] + (e.leaveMin - e.startMin);
  }
  return { current: reached ? open[0] : null, next: todo[0] ?? null, arrive, projected };
}

/** Ngày thứ mấy của chuyến (0 là ngày đầu) và giờ tính theo ngày đó, sau khi xét chuyện qua nửa đêm. */
function dayAt(plan: Plan, start: Date, date: Date, min: number, done: ReadonlySet<string>, ctx: PlanContext) {
  const offset = daysBetween(start, date);
  const yesterday = tripDays(plan)[offset - 1];
  if (min < NIGHT_END && yesterday) {
    const list = entries(plan, yesterday, ctx);
    const last = list.at(-1);
    const late = (daySummary(plan, yesterday, ctx).endMin ?? 0) >= LATE_END;
    if (last && !done.has(last.id) && (late || list.some((e) => done.has(e.id)))) return { offset: offset - 1, min: min + 1440 };
  }
  return { offset, min };
}

export function todayState(
  plan: Plan,
  now: { date: string; min: number },
  done: string[],
  ctx: PlanContext,
  /** `TodayLog.leftAt`. Không có thì sau khi đã xong một điểm, điểm kế chỉ được coi là "đang tới". */
  leftAt?: number,
): TodayState {
  const start = parseDate(plan.startDate);
  const date = parseDate(now.date);
  if (!start || !date) return { phase: 'chua-chon-ngay' };
  return stateAt(plan, dayAt(plan, start, date, now.min, new Set(done), ctx), done, ctx, leftAt);
}

function stateAt(plan: Plan, { offset, min }: { offset: number; min: number }, done: string[], ctx: PlanContext, leftAt?: number): TodayState {
  if (offset < 0) return { phase: 'chua-toi', daysLeft: -offset };
  const day = tripDays(plan)[offset];
  if (!day) return { phase: 'da-xong' };
  // Giờ rời đi ghi sau nửa đêm theo đồng hồ: đưa về cùng thang với `min`.
  const left = min >= 1440 && leftAt !== undefined && leftAt < NIGHT_END ? leftAt + 1440 : leftAt;
  return dayState(plan, day, min, done, ctx, left);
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
    const night = dayAt(plan, start, date, now.min, new Set(prev.done), ctx);
    if (night.min >= 1440) [at, log] = [night, prev];
  }
  return { log, state: stateAt(plan, at, log.done, ctx, log.leftAt) };
}

/** Xem thử một ngày, giờ giả định là lúc xuất phát. */
export function previewState(plan: Plan, day: DayNumber, ctx: PlanContext) {
  const first = entries(plan, day, ctx)[0];
  return dayState(plan, day, first ? first.arriveMin - first.driveMin : 0, [], ctx);
}

function dayState(
  plan: Plan,
  day: DayNumber,
  min: number,
  done: string[],
  ctx: PlanContext,
  leftAt?: number,
): Extract<TodayState, { phase: 'dang-di' }> {
  const days = tripDays(plan);
  const doneSet = new Set(done);
  const list = entries(plan, day, ctx);
  const at = project(list, doneSet, min, leftAt);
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
  const eta = at.current === null && next && leftAt !== undefined ? leftAt + next.driveMin : null;

  return {
    phase: 'dang-di',
    day,
    stops,
    nowMin: min,
    onRoadEta: eta !== null && min < eta ? eta : null,
    currentIndex: at.current,
    nextIndex: at.next,
    leaveByMin: next ? next.startMin - next.driveMin : null,
    arriveMin: at.arrive,
    lateMin,
    nextOpen: place ? openAt(place, weekdayOf(plan, day), at.arrive!) : null,
    homeMin: daySummary(plan, day, ctx).endMin,
    ...(first && { tomorrow: { day: tomorrowDay, leaveMin: first.arriveMin - first.driveMin, firstId: first.id } }),
    ...(lateMin >= DROP_FROM && catchUp(plan, day, ctx, list, at, doneSet, min, leftAt, lateMin)),
  };
}

/** Điểm mà bỏ riêng nó là điểm sau nó kịp giờ: ưu tiên bỏ chính điểm kế, rồi hạng thấp, rồi chơi ngắn. */
function catchUp(
  plan: Plan,
  day: DayNumber,
  ctx: PlanContext,
  list: Entry[],
  at: Where,
  done: ReadonlySet<string>,
  now: number,
  leftAt: number | undefined,
  lateMin: number,
): { dropToCatchUp: string; rescues: string; dropGainMin: number } | undefined {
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
    const late = project(shorter, done, now, leftAt).projected[k] - target.startMin;
    if (late > ON_TIME || (i !== at.next && before <= ON_TIME)) return [];
    const gain = (i === at.next ? lateMin : before) - Math.max(0, late);
    // Bỏ chính điểm kế thì cứu được điểm kế mới.
    return [{ id: e.id, rescues: target.id, later: i !== at.next, gain, rank: rank[place.tier], duration: place.durationMin, i }];
  });
  const best = options.sort((a, b) => Number(a.later) - Number(b.later) || a.rank - b.rank || a.duration - b.duration || a.i - b.i)[0];
  return best && { dropToCatchUp: best.id, rescues: best.rescues, dropGainMin: best.gain };
}
