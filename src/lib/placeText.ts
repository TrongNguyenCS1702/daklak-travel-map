/** Chữ về một địa điểm mà nhiều màn dùng chung. */
import type { Place } from '../data/types';
import { durationLabel } from './format';

const VERB = { 'an-uong': 'ăn', 'ca-phe': 'ngồi' } as const;

/** Nơi trong nhóm cà phê mà tới để tham quan, không phải để ngồi uống. */
const TOUR = /bảo tàng|đường sách|làng cà phê|farm/i;

/** "ăn 45 phút", "ngồi 1 giờ", "chơi 1 giờ 30"; chỗ ngủ thì null, ở bao lâu không phải điều cần nói. */
export function stayText(place: Pick<Place, 'category' | 'durationMin'> & { name?: string }): string | null {
  if (place.category === 'luu-tru') return null;
  const tour = place.category === 'ca-phe' && TOUR.test(place.name ?? '');
  const verb = (!tour && VERB[place.category as keyof typeof VERB]) || 'chơi';
  return `${verb} ${durationLabel(place.durationMin).replace('~', '')}`;
}

/** Nơi có giờ đóng cửa: chưa biết giờ thì phải nói. Buôn, hồ, đường phố ngoài trời thì không. */
export function hasClosingTime(place: Pick<Place, 'name' | 'category' | 'ticket' | 'goodFor'>): boolean {
  const free = !!place.goodFor?.includes('mien-phi');
  if (place.category === 'an-uong' || (place.category === 'ca-phe' && !free)) return true;
  if (/bảo tàng|chùa|đình|nhà thờ|nhà đày|biệt điện|làng cà phê/i.test(place.name)) return true;
  if (!place.ticket || /miễn phí/i.test(place.ticket)) return false;
  // Hồ, suối có vé vào khu du lịch thì cũng đóng cổng.
  return /khu du lịch/i.test(place.ticket) || !/^(Hồ|Buôn|Bến|Suối) /.test(place.name);
}

const money = new Intl.NumberFormat('vi-VN');

/** "30.000–50.000đ một người", "từ 300.000đ một phòng một đêm"; chưa có số thì null. */
export function priceText({ category, priceFrom: from, priceTo: to }: Pick<Place, 'category' | 'priceFrom' | 'priceTo'>): string | null {
  if (from === undefined && to === undefined) return null;
  const sum =
    from === undefined ? `tới ${money.format(to!)}đ` : to === undefined ? `từ ${money.format(from)}đ` : from === to ? `${money.format(from)}đ` : `${money.format(from)}–${money.format(to)}đ`;
  return `${sum[0].toUpperCase()}${sum.slice(1)} ${category === 'luu-tru' ? 'một phòng một đêm' : 'một người'}`;
}
