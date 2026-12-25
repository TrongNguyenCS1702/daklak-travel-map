/**
 * Nhớ `dayView` của từng ngày: đổi ngày qua lại hay mở lại Lịch trình không phải tính lại gợi ý. Chỉ giữ
 * cho lịch còn được dùng tới (WeakMap theo `plan.slots`, mà mọi thao tác đổi lịch đều tạo mảng mới).
 */
import { dayView, type DayView } from './dayView';
import type { PlanContext } from './daySummary';
import type { DayNumber, Plan } from './itinerary';

const cache = new WeakMap<Plan['slots'], Map<DayNumber, { reads: unknown[]; view: DayView }>>();

/** Mọi thứ `dayView` đọc ngoài `slots`; ghi chú và số người không có ở đây. */
const inputs = (plan: Plan, ctx: PlanContext) => [
  plan.unscheduled, plan.days, plan.dayStart, plan.startDate, plan.custom, ctx.places, ctx.drive, ctx.liked,
];

export function cachedDayView(plan: Plan, day: DayNumber, ctx: PlanContext): DayView {
  const days = cache.get(plan.slots) ?? new Map<DayNumber, { reads: unknown[]; view: DayView }>();
  cache.set(plan.slots, days);
  const reads = inputs(plan, ctx);
  const hit = days.get(day);
  if (hit && hit.reads.every((x, i) => x === reads[i])) return hit.view;
  const view = dayView(plan, day, ctx);
  days.set(day, { reads, view });
  return view;
}
