/**
 * Nhớ `dayView` của từng ngày: đổi ngày qua lại hay mở lại Lịch trình không phải tính lại gợi ý. Chỉ giữ
 * cho lịch còn được dùng tới (WeakMap theo `plan.slots`, mà mọi thao tác đổi lịch đều tạo mảng mới).
 */
import { dayView, type DayView } from './dayView';
import type { PlanContext } from './daySummary';
import type { DayNumber, Plan } from './itinerary';

const cache = new WeakMap<Plan['slots'], Map<DayNumber, { reads: unknown[]; view: DayView }>>();

/**
 * Mỗi trường của lịch và của ngữ cảnh: `dayView` có đọc không. Thêm trường mới mà chưa ghi ở đây thì tsc báo;
 * ghi `false` mà `dayView` lại đọc thì test báo.
 */
export const PLAN_READS: Record<keyof Plan, boolean> = {
  v: false, days: true, slots: true, unscheduled: true, custom: true, notes: false, startDate: true, people: false, dayStart: true,
};
export const CTX_READS: Record<keyof PlanContext, boolean> = { places: true, drive: true, liked: true };

const used = <K extends string>(table: Record<K, boolean>) => (Object.keys(table) as K[]).filter((k) => table[k]);
const PLAN_KEYS = used(PLAN_READS);
const CTX_KEYS = used(CTX_READS);

/** Giá trị của mọi trường trên, dài không đổi: dùng làm khoá ở đây và làm deps của hook. */
export const dayViewInputs = (plan: Plan, ctx: PlanContext): unknown[] => [
  ...PLAN_KEYS.map((k) => plan[k]),
  ...CTX_KEYS.map((k) => ctx[k]),
];

export function cachedDayView(plan: Plan, day: DayNumber, ctx: PlanContext): DayView {
  const days = cache.get(plan.slots) ?? new Map<DayNumber, { reads: unknown[]; view: DayView }>();
  cache.set(plan.slots, days);
  const reads = dayViewInputs(plan, ctx);
  const hit = days.get(day);
  if (hit && hit.reads.every((x, i) => x === reads[i])) return hit.view;
  const view = dayView(plan, day, ctx);
  days.set(day, { reads, view });
  return view;
}
