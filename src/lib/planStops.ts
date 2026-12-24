/** Điểm của mọi ngày theo thứ tự đi, cho bản đồ vẽ cột mốc và đường. Điểm ẩn không lên bản đồ. */
import { PLACES } from '../data/places';
import type { Place } from '../data/types';
import { activeSlotKeys, type DayNumber, type Plan } from './itinerary';
import { dayStops } from './timeline';

export interface PlanStop { day: DayNumber; id: string; order: number }

export function planStops(plan: Plan, places: Place[] = PLACES): PlanStop[] {
  const hidden = new Set(places.filter((p) => p.hidden).map((p) => p.id));
  const days = [...new Set(activeSlotKeys(plan.days).map((k) => Number(k[0]) as DayNumber))];
  return days.flatMap((day) =>
    dayStops(plan, day)
      .filter((s) => !hidden.has(s.id))
      .map((s, i) => ({ day, id: s.id, order: i + 1 })),
  );
}
