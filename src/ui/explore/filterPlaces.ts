import { TIERS, type Category, type Place } from '../../data/types';
import { matchesQuery } from '../../lib/search';

/** Tìm và lọc dùng chung cho danh sách và bản đồ. Không chọn loại nào là lấy hết; điểm nên đi đứng trước. */
export function filterPlaces(places: Place[], query: string, categories: Category[]): Place[] {
  return places
    .filter((p) => (categories.length === 0 || categories.includes(p.category)) && matchesQuery(p, query))
    .sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier));
}
