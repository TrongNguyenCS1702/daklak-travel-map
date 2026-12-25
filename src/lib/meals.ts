/** Chỗ nào tính là chỗ ăn của một buổi; dùng chung để gợi ý, nút sửa và tìm quán không nói khác nhau. */
import type { Place, Slot } from '../data/types';

/** Quán ăn (chưa ghi `meals` thì coi như bán mọi bữa), hoặc quán cà phê có ghi bán bữa đó. */
export function servesMeal(place: Pick<Place, 'category' | 'meals'>, slot: Slot): boolean {
  if (place.category === 'an-uong') return !place.meals || place.meals.includes(slot);
  return place.category === 'ca-phe' && !!place.meals?.includes(slot);
}
