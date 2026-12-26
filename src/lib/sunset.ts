/** Điểm hoàng hôn và giờ mặt trời lặn; dòng thời gian, cảnh báo và xếp lịch cùng dùng. */
import type { Place } from '../data/types';
import { movePlace, placeAt, type DayNumber, type Plan, type SlotKey } from './itinerary';
import { sunTimes } from './sun';
import { dayDate } from './tripDate';

/** Nơi hẹn ngắm hoàng hôn: hợp hoàng hôn và nên đi chiều hoặc tối (hồ Lắk nên đi sáng thì không tính). */
export const isSunsetSpot = (p: Pick<Place, 'goodFor' | 'bestSlot'>): boolean =>
  !!p.goodFor?.includes('hoang-hon') && (p.bestSlot === 'chieu' || p.bestSlot === 'toi');

/** Giờ mặt trời lặn ở một điểm; chưa chọn ngày đi thì lấy giữa tháng 1, mùa của chuyến. */
export function sunsetOf(plan: Plan, day: DayNumber, lngLat: [number, number]): number {
  const date = dayDate(plan, day);
  const ymd = date ? { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() } : { y: 2027, m: 1, d: 15 };
  return sunTimes(ymd, lngLat).setMin;
}

/** Vị trí cuối buổi khi thêm bằng nút: cuối chiều đang là điểm hoàng hôn thì chen ngay trước nó, để còn ngắm được. */
export function endIndex(plan: Plan, key: SlotKey, places: Place[], id?: string): number {
  const list = (plan.slots[key] ?? []).filter((x) => x !== id);
  const last = key.endsWith('-chieu') && places.find((p) => p.id === list.at(-1));
  return last && isSunsetSpot(last) ? list.length - 1 : list.length;
}

/** Như `addToSlot`, nhưng không đẩy điểm hoàng hôn khỏi cuối buổi chiều. */
export function addBeforeSunset(plan: Plan, id: string, to: SlotKey | 'unscheduled', places: Place[]): Plan {
  if (placeAt(plan, id) === to) return plan;
  return movePlace(plan, id, to, to === 'unscheduled' ? Infinity : endIndex(plan, to, places, id));
}
