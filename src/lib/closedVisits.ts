/** Điểm trong lịch rơi vào ngày nó nghỉ. Tách khỏi prep.ts để bản in khỏi kéo cả Cẩm nang vào gói đầu. */
import { PLACES } from '../data/places';
import type { Slot } from '../data/types';
import { activeSlotKeys, type DayNumber, type Plan } from './itinerary';
import { openAt } from './openHours';
import { dayDate, dayLabel } from './tripDate';

export interface ClosedVisit { placeId: string; name: string; day: DayNumber; label: string; weekday: string }

const PLACE = new Map(PLACES.map((p) => [p.id, p]));

export function closedVisits(plan: Plan): ClosedVisit[] {
  return activeSlotKeys(plan.days).flatMap((key) => {
    const day = Number(key.split('-')[0]) as DayNumber;
    const date = dayDate(plan, day);
    if (!date) return [];
    return (plan.slots[key] ?? [])
      .filter((id) => {
        const place = PLACE.get(id);
        const at = place && openAt(place, date.getDay(), 720);
        return at?.state === 'dong' && at.closedAllDay;
      })
      .map((id) => ({
        placeId: id,
        name: PLACE.get(id)!.name,
        day,
        label: dayLabel(plan, day),
        weekday: date.getDay() === 0 ? 'Chủ nhật' : `thứ ${['Hai', 'Ba', 'Tư', 'Năm', 'Sáu', 'Bảy'][date.getDay() - 1]}`,
      }));
  });
}
