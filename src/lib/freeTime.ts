/**
 * "Còn trống": đang ở một điểm hoặc vừa xong mà còn lâu mới phải đi. Gợi ý lấy từ `ideasForSlot` của Lịch trình;
 * ở đây chỉ lọc lại theo giờ thật và chỗ đang đứng.
 */
import type { Place, Slot } from '../data/types';
import { addsProblem, dayHealth, walkDay, weekdayOf, type PlanContext } from './daySummary';
import { GAP_MIN } from './dayView';
import { activeSlotKeys, dayEnds, isCustom, movePlace, type Plan, type SlotKey } from './itinerary';
import { slotLoad } from './timeline';
import { servesMeal } from './meals';
import { openAt, openDuring } from './openHours';
import { ideasForSlot } from './suggest';
import { startTimes, type TodayState } from './today';

/** Trống từ chừng này phút mới nói. */
const FREE_FROM = 60;
/** Trễ từ chừng này phút là đang trễ: không rủ thêm gì. */
const LATE = 10;

export interface FreeIdea {
  id: string;
  /** Lịch sau khi thêm chỗ này ngay sau điểm đang đứng. */
  plan: Plan;
  /** Phút lái thêm so với đi thẳng tới điểm kế. */
  extraMin: number;
  /** Giờ đóng cửa, khi có đóng trong ngày. */
  until?: number;
}
export interface FreeTime {
  /** Chơi xong điểm đang ở lúc này; vừa xong rồi thì không có. */
  finishMin?: number;
  from: string;
  next: string;
  /** Từ lúc rảnh tới giờ phải đi. */
  minutes: number;
  slot: SlotKey;
  /** Điểm kế không hẹn giờ và đang mở: đi sớm cũng được. Không có `until` lẫn `allDay` là chưa rõ giờ mở. */
  early?: { until?: number; allDay?: true };
  /** Lịch trình còn gợi ý cho buổi này. */
  more: boolean;
  ideas: FreeIdea[];
}

/** Buổi chứa phút `min`. */
const slotAt = (min: number) => (min < 660 ? 'sang' : min < 810 ? 'trua' : min < 1080 ? 'chieu' : 'toi');

export function freeTime(
  plan: Plan,
  state: Extract<TodayState, { phase: 'dang-di' }>,
  ctx: PlanContext,
  limit = 2,
): FreeTime | undefined {
  const { idle, nextIndex, leaveByMin, lateMin, nowMin, day, stops } = state;
  if (!idle || nextIndex === null || lateMin >= LATE) return;
  const start = idle.finishMin ?? nowMin;
  const minutes = leaveByMin! - start;
  if (minutes < FREE_FROM) return;

  const at = stops.findIndex((s) => s.id === idle.from);
  const next = stops[nextIndex];
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  const weekday = weekdayOf(plan, day);
  const keys = activeSlotKeys(plan.days).filter((k) => k.startsWith(`${day}-`));
  const fromSlot = keys.indexOf(stops[at].slot);
  const nextSlot = keys.indexOf(next.slot);
  // Điểm kế đứng trước điểm đang đứng trong lịch (đi ngược thứ tự): chỗ mới phải chen ngay trước điểm kế.
  const backwards = nextIndex < at;
  // Buổi theo giờ rảnh, nhưng phải nằm giữa điểm đang đứng và điểm kế.
  // Đi ngược mà hai điểm khác buổi thì buổi của điểm đang đứng không còn là mốc dưới.
  let k = Math.min(Math.max(keys.indexOf(`${day}-${slotAt(start)}` as SlotKey), fromSlot > nextSlot ? 0 : fromSlot), nextSlot);
  // Ăn trưa rồi thì gợi ý trưa (chỉ có quán ăn) không còn đúng: sang buổi chiều, và đừng rủ ăn nữa.
  const lunched = stops.slice(0, at + 1).some((s) => s.slot.endsWith('-trua') && meal(byId.get(s.id), 'trua'));
  if (lunched && keys[k].endsWith('-trua') && k < nextSlot) k += 1;
  const slot = keys[k];
  const full = byId.get(idle.from)?.category === 'an-uong' || (lunched && slotAt(start) === 'trua');
  const held = plan.slots[slot] ?? [];
  // Đi ngược: ngay trước điểm kế, hoặc cuối một buổi sớm hơn buổi của nó.
  const index = backwards
    ? slot === next.slot ? held.indexOf(next.id) : held.length
    : slot === stops[at].slot ? held.indexOf(idle.from) + 1 : 0;

  // Mục riêng không có toạ độ: tính đường từ và tới địa điểm thật gần nhất.
  const real = (list: typeof stops) => list.find((s) => !isCustom(plan, s.id))?.id;
  const ends = dayEnds(plan, day, ctx.places);
  const before = real(stops.slice(0, at + 1).reverse()) ?? ends.from;
  const after = real(stops.slice(nextIndex)) ?? ends.to;
  const health = dayHealth(plan, day, ctx);
  const times = (p: Plan) => [startTimes(p, day, ctx), new Map(walkDay(p, day, ctx).flatMap((w) => w.line.map((t) => [t.id, t.startMin])))];
  const old = times(plan);
  /** Có điểm nào bị lùi giờ so với lịch cũ, ở màn Hôm nay hay ở Cả chuyến. */
  const pushes = (now: Map<string, number>[]) => old.some((list, i) => [...list].some(([id, min]) => now[i].get(id)! > min));

  const raw = ideasForSlot(plan, slot, ctx, { limit: ctx.places.length });
  const ideas: FreeIdea[] = [];
  for (const { placeId: id } of raw) {
    if (ideas.length >= limit) break;
    const place = byId.get(id)!;
    // Phải hẹn thuyền hay đúng giờ tour thì không rủ ngang được.
    if (place.board || place.startsAt || (full && place.category === 'an-uong')) continue;
    const arrive = start + ctx.drive(before, id);
    const leave = arrive + place.durationMin;
    if (leave + ctx.drive(id, after) > next.startMin || openDuring(place, weekday, arrive, leave) !== true) continue;
    const added = movePlace(plan, id, slot, index);
    const moved = times(added);
    // Thêm xong mà màn báo trễ ngay, có gì bị lùi, hay lịch sinh cảnh báo mới, thì không rủ.
    if (arrive - moved[0].get(id)! >= LATE || pushes(moved) || addsProblem(health, dayHealth(added, day, ctx))) continue;
    const open = openAt(place, weekday, arrive);
    ideas.push({
      id,
      plan: added,
      extraMin: Math.max(0, ctx.drive(before, id) + ctx.drive(id, after) - ctx.drive(before, after)),
      ...(open.state === 'mo' && open.until < 1440 && { until: open.until }),
    });
  }

  /** Đi ngay bây giờ tới điểm kế mà chơi được trọn lượt thì không phải đợi tới giờ rời. */
  const early = (): FreeTime['early'] => {
    const place = byId.get(next.id);
    const nextMeal = next.slot.split('-')[1] as Slot;
    if (!place || place.category === 'an-uong' || (meal(place, nextMeal) && /-(trua|toi)$/.test(next.slot)) || place.startsAt) return;
    const arrive = start + ctx.drive(before, next.id);
    const open = openDuring(place, weekday, arrive, arrive + place.durationMin);
    if (open === false) return;
    if (open === null) return {};
    const now = openAt(place, weekday, arrive);
    if (now.state !== 'mo') return {};
    // Mở suốt cả ngày đêm thì không có giờ đóng để nói; qua nửa đêm thì vẫn nói giờ đóng.
    return now.until - arrive >= 1440 ? { allDay: true } : { until: now.until };
  };
  const soon = early();

  // Cùng điều kiện mở khối gợi ý của Cả chuyến cho buổi này.
  const load = slotLoad(plan, slot, ctx.places, ctx.drive);
  const fed = slot.endsWith('-trua') && (plan.slots[slot] ?? []).some((id) => !byId.has(id) || servesMeal(byId.get(id)!, 'trua'));
  return {
    ...(idle.finishMin !== undefined && { finishMin: idle.finishMin }),
    from: idle.from,
    next: next.id,
    minutes,
    slot,
    ...(soon && { early: soon }),
    more: !fed && load.capacityMin - load.usedMin >= GAP_MIN && raw.length > 0,
    ideas,
  };
}

const meal = (place: Place | undefined, slot: Slot) => !!place && servesMeal(place, slot);
