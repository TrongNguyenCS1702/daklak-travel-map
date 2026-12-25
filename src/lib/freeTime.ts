/**
 * "Còn trống": đang ở một điểm hoặc vừa xong mà còn lâu mới phải đi. Gợi ý lấy từ `ideasForSlot` của Lịch trình;
 * ở đây chỉ lọc lại theo giờ thật và chỗ đang đứng.
 */
import { BMT_ORIGIN } from '../data/types';
import { addsProblem, dayHealth, weekdayOf, type PlanContext } from './daySummary';
import { dayView } from './dayView';
import { activeSlotKeys, isCustom, movePlace, type Plan, type SlotKey } from './itinerary';
import { openAt, openDuring } from './openHours';
import { ideasForSlot } from './suggest';
import { slotTimeline } from './timeline';
import type { TodayState } from './today';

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
  const keys = activeSlotKeys(plan.days).filter((k) => k.startsWith(`${day}-`));
  // Buổi theo giờ rảnh, nhưng phải nằm giữa điểm đang đứng và điểm kế.
  const wanted = keys.indexOf(`${day}-${slotAt(start)}` as SlotKey);
  const slot = keys[Math.min(Math.max(wanted, keys.indexOf(stops[at].slot)), keys.indexOf(next.slot))];
  const index = slot === stops[at].slot ? plan.slots[slot]!.indexOf(idle.from) + 1 : 0;

  // Mục riêng không có toạ độ: tính đường từ và tới địa điểm thật gần nhất.
  const real = (list: typeof stops) => list.find((s) => !isCustom(plan, s.id))?.id ?? BMT_ORIGIN.id;
  const before = real(stops.slice(0, at + 1).reverse());
  const after = real(stops.slice(nextIndex));
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  const weekday = weekdayOf(plan, day);
  const health = dayHealth(plan, day, ctx);

  const ideas: FreeIdea[] = [];
  for (const { placeId: id } of ideasForSlot(plan, slot, ctx, { limit: ctx.places.length })) {
    if (ideas.length >= limit) break;
    const place = byId.get(id)!;
    // Phải hẹn thuyền hay đúng giờ tour thì không rủ ngang được.
    if (place.board || place.startsAt) continue;
    const arrive = start + ctx.drive(before, id);
    const leave = arrive + place.durationMin;
    if (leave + ctx.drive(id, after) > next.startMin || openDuring(place, weekday, arrive, leave) !== true) continue;
    const added = movePlace(plan, id, slot, index);
    // Thêm xong mà màn báo trễ ngay, hay lịch sinh cảnh báo mới, thì không rủ.
    const booked = slotTimeline(added, slot, ctx.places, ctx.drive).find((t) => t.id === id)!;
    if (arrive - booked.startMin >= LATE || addsProblem(health, dayHealth(added, day, ctx))) continue;
    const open = openAt(place, weekday, arrive);
    ideas.push({
      id,
      plan: added,
      extraMin: Math.max(0, ctx.drive(before, id) + ctx.drive(id, after) - ctx.drive(before, after)),
      ...(open.state === 'mo' && open.until < 1440 && { until: open.until }),
    });
  }
  return {
    ...(idle.finishMin !== undefined && { finishMin: idle.finishMin }),
    from: idle.from,
    next: next.id,
    minutes,
    slot,
    more: !!dayView(plan, day, ctx).gaps.get(slot)?.ideas.length,
    ideas,
  };
}
