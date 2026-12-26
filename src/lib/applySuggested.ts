/** Nhận lịch gợi ý vào lịch đang có. */
import type { Place } from '../data/types';
import { activeSlotKeys, addToSlot, emptyPlan, isCustom, placeAt, withDayStart, type Plan } from './itinerary';
import { addBeforeSunset } from './sunset';
import { slotLoad } from './timeline';

/**
 * Thay các buổi bằng lịch gợi ý nhưng giữ những gì người dùng tự làm ra: ghi chú, ngày đi, số người,
 * điểm chưa xếp và mục riêng. Mục riêng ở lại buổi cũ nếu còn đủ giờ, không thì vào "Chưa xếp".
 */
export function applySuggested(
  plan: Plan,
  suggestion: Plan,
  places: Place[],
  drive: (a: string, b: string) => number,
): Plan {
  const known = new Set(places.map((p) => p.id));
  let next: Plan = { ...emptyPlan(plan.days), custom: plan.custom, notes: { ...suggestion.notes, ...plan.notes } };
  for (const k of activeSlotKeys(plan.days)) next.slots[k] = (suggestion.slots[k] ?? []).filter((id) => known.has(id));
  if (plan.startDate !== undefined) next.startDate = plan.startDate;
  if (plan.people !== undefined) next.people = plan.people;
  next = withDayStart(next, { ...suggestion.dayStart });

  const rest = plan.unscheduled.filter((id) => !isCustom(plan, id) && placeAt(next, id) === null);
  next.unscheduled = [...next.unscheduled, ...rest];
  for (const id of Object.keys(plan.custom)) {
    const was = placeAt(plan, id);
    const slot = was && was !== 'unscheduled' ? was : null;
    const kept = slot ? addBeforeSunset(next, id, slot, places) : next;
    next = slot && !slotLoad(kept, slot, places, drive).overloaded ? kept : addToSlot(next, id, 'unscheduled');
  }
  return next;
}
