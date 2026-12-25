/** Màn "Hôm nay": đang ở đâu trong lịch, điểm kế, giờ nên đi, trễ bao nhiêu. Giờ là phút từ 0h của ngày đang đi. */
import type { Slot } from '../data/types';
import { daySummary, weekdayOf, type PlanContext } from './daySummary';
import { isCustom, removeFromPlan, type DayNumber, type Plan, type SlotKey } from './itinerary';
import { openAt, type OpenState } from './openHours';
import { arrivalAt, slotTimeline } from './timeline';
import { daysBetween, parseDate, tripDays } from './tripDate';

/** Khoá bộ nhớ `dl-hom-nay-v1`. `leftAt`: phút đánh dấu xong điểm vừa rồi, hoặc lúc bấm Chỉ đường. */
export interface TodayLog { date: string; done: string[]; leftAt?: number }

/** Đọc bộ nhớ (chuỗi JSON hoặc đã giải); hỏng hay của ngày khác thì bắt đầu lại. */
export function readTodayLog(raw: unknown, today: string): TodayLog {
  let value = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch {
      value = null;
    }
  }
  const o = (value ?? {}) as Partial<Record<keyof TodayLog, unknown>>;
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

/** Sau nửa đêm, tới giờ này vẫn là ngày hôm trước nếu lịch hôm đó về muộn từ LATE_END. */
const NIGHT_END = 180;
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
  const reached = started ? leftAt !== undefined && now >= leftAt + head.driveMin : now >= head.startMin;
  const todo = reached ? open.slice(1) : open;

  if (reached && started && leftAt !== undefined) projected[open[0]] = Math.max(head.startMin, leftAt + head.driveMin);

  // Giờ rảnh chân để đi tiếp.
  const stay = projected[open[0]] + (head.leaveMin - head.startMin);
  let free = reached ? Math.max(now, stay) : started ? (leftAt ?? now) : now;
  let arrive: number | null = null;
  for (const i of todo) {
    const e = list[i];
    const slot = e.slot.split('-')[1] as Slot;
    // Chưa đi đâu thì không đi sớm hơn lịch.
    if (!started && !reached && i === todo[0]) free = Math.max(free, e.arriveMin - e.driveMin);
    const at = arrivalAt(slot, e.first, free, e.driveMin);
    arrive ??= at;
    projected[i] = Math.max(at, e.fixedMin ?? 0);
    free = projected[i] + (e.leaveMin - e.startMin);
  }
  return { current: reached ? open[0] : null, next: todo[0] ?? null, arrive, projected };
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
  const days = tripDays(plan);
  let offset = daysBetween(start, date);
  let min = now.min;
  const yesterday = days[offset - 1];
  if (min <= NIGHT_END && yesterday && (daySummary(plan, yesterday, ctx).endMin ?? 0) >= LATE_END) {
    offset -= 1;
    min += 1440;
  }
  if (offset < 0) return { phase: 'chua-toi', daysLeft: -offset };
  const day = days[offset];
  if (!day) return { phase: 'da-xong' };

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
  const tomorrowDay = days[offset + 1];
  const first = tomorrowDay ? entries(plan, tomorrowDay, ctx)[0] : undefined;

  return {
    phase: 'dang-di',
    day,
    stops,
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
