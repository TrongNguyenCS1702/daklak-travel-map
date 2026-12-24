import { validatePlaces } from './validatePlaces';
import type { Place } from './types';
import raw from './places.json';

const result = validatePlaces(raw);
if (!result.ok) throw new Error(`places.json không hợp lệ:\n${result.errors.join('\n')}`);

export const PLACES: Place[] = result.places;
/** Các điểm được phép hiện lên giao diện. PLACES còn giữ điểm ẩn để đọc lịch và link cũ. */
export const VISIBLE_PLACES: Place[] = PLACES.filter((p) => !p.hidden);
