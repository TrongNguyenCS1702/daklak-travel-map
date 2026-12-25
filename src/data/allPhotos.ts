/** Cho test: mỗi điểm với đủ ảnh. Trên trang, ảnh từ thứ hai nằm ở placeDetails.json và chỉ tải cùng trang chi tiết. */
import type { Photo, Place } from './types';
import { PLACES } from './places';
import details from './placeDetails.json';

const later = details as Record<string, { photos?: Photo[] }>;

export const WITH_ALL_PHOTOS: Place[] = PLACES.map((p) => ({ ...p, photos: [...p.photos, ...(later[p.id]?.photos ?? [])] }));
