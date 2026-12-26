/** Chỗ nào tính là chỗ ăn của một buổi; dùng chung để gợi ý, nút sửa và tìm quán không nói khác nhau. */
import type { Place, Slot } from '../data/types';

const DRINK = /^(nếm )?(cà phê|cold brew|trà|sinh tố|nước)/i;

/**
 * Quán ăn (chưa ghi `meals` thì coi như bán mọi bữa), hoặc quán cà phê có ghi bán bữa đó và có món ăn.
 * Với quán chỉ có đồ uống, `meals` là giờ ngồi được, không phải bữa ăn.
 */
export function servesMeal(place: Pick<Place, 'category' | 'meals' | 'dishes'>, slot: Slot): boolean {
  if (place.category === 'an-uong') return !place.meals || place.meals.includes(slot);
  return place.category === 'ca-phe' && !!place.meals?.includes(slot) && !!place.dishes?.some((d) => !DRINK.test(d));
}
