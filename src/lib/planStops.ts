/** Điểm của mọi ngày theo thứ tự đi, cho bản đồ vẽ cột mốc và đường. Điểm ẩn không lên bản đồ. */
import { PLACES } from '../data/places';
import type { Place } from '../data/types';
import { activeSlotKeys, type DayNumber, type Plan } from './itinerary';
import { dayStops } from './timeline';

/** `late`: chỗ lưu trú xếp buổi chiều, tối, để bản đồ biết tối đó ngủ ở đâu (xem `dayEnds.ts`). */
export interface PlanStop { day: DayNumber; id: string; order: number; late?: true }

export function planStops(plan: Plan, places: Place[] = PLACES): PlanStop[] {
  const hidden = new Set(places.filter((p) => p.hidden).map((p) => p.id));
  const evening = new Set(activeSlotKeys(plan.days).filter((k) => /-(chieu|toi)$/.test(k)).flatMap((k) => plan.slots[k] ?? []));
  const late = new Set(places.filter((p) => p.category === 'luu-tru' && evening.has(p.id)).map((p) => p.id));
  const days = [...new Set(activeSlotKeys(plan.days).map((k) => Number(k[0]) as DayNumber))];
  return days.flatMap((day) =>
    dayStops(plan, day)
      .filter((s) => !hidden.has(s.id))
      .map((s, i): PlanStop => ({ day, id: s.id, order: i + 1, ...(late.has(s.id) && { late: true }) })),
  );
}
