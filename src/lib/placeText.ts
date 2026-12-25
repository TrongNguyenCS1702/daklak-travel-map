/** Chữ về một địa điểm mà nhiều màn dùng chung. */
import type { Place } from '../data/types';
import { durationLabel } from './format';

const VERB = { 'an-uong': 'ăn', 'ca-phe': 'ngồi' } as const;

/** "ăn 45 phút", "ngồi 1 giờ", "chơi 1,5 giờ"; chỗ ngủ thì null, ở bao lâu không phải điều cần nói. */
export function stayText(place: Pick<Place, 'category' | 'durationMin'>): string | null {
  if (place.category === 'luu-tru') return null;
  const verb = VERB[place.category as keyof typeof VERB] ?? 'chơi';
  return `${verb} ${durationLabel(place.durationMin).replace('~', '')}`;
}

/** Nơi có giờ đóng cửa: chưa biết giờ thì phải nói. Buôn, hồ, đường phố ngoài trời thì không. */
export function hasClosingTime(place: Pick<Place, 'name' | 'category' | 'ticket' | 'goodFor'>): boolean {
  const free = !!place.goodFor?.includes('mien-phi');
  if (place.category === 'an-uong' || (place.category === 'ca-phe' && !free)) return true;
  if (/bảo tàng|chùa|đình|nhà thờ|nhà đày|biệt điện|làng cà phê/i.test(place.name)) return true;
  return !!place.ticket && !/miễn phí/i.test(place.ticket) && !/^(Hồ|Buôn|Bến|Suối) /.test(place.name);
}
