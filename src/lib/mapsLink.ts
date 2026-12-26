import { BMT_ORIGIN, type Place } from '../data/types';

const MAX_WAYPOINTS = 9;
const ll = ([lng, lat]: [number, number]) => `${lat},${lng}`;

/** Toạ độ chưa chắc thì tìm theo tên và địa chỉ, trừ khi đã có chỗ lên thuyền. */
const byText = (place: Place) => !!place.coordPrecision && !place.board;

/** Nơi phải đi thuyền thì chỉ đường tới chỗ lên thuyền, không tới ghim bên kia nước. */
function target(place: Place): string {
  if (!byText(place)) return ll(place.board?.lngLat ?? place.lngLat);
  const where = place.address ?? '';
  const province = /Đắk Lắk|Buôn Ma Thuột/.test(where) ? '' : 'Đắk Lắk';
  return [place.name, where, province].filter(Boolean).join(', ');
}

const param = (place: Place) => (byText(place) ? encodeURIComponent(target(place)) : target(place));

export function placeUrl(place: Place): string {
  return `https://www.google.com/maps/search/?api=1&query=${param(place)}`;
}

/** Tìm theo tên để Google Maps mở trang của nơi đó (có ảnh), không chỉ một ghim toạ độ. */
export function photosUrl(place: Place): string {
  const name = place.name.split(':')[0].replace(/\s*\(.*?\)/g, '');
  const where = place.address ?? '';
  const province = /Đắk Lắk|Buôn Ma Thuột/.test(where) ? '' : 'Đắk Lắk';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([name, where, province].filter(Boolean).join(', '))}`;
}

/** Mở thẳng dẫn đường tới `destination`; không ghi điểm xuất phát để Google lấy vị trí hiện tại. */
const navigateTo = (destination: string) =>
  `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=driving&dir_action=navigate`;

export const directionsUrl = (place: Place): string => navigateTo(param(place));
export const HOME_DIRECTIONS_URL = navigateTo(ll(BMT_ORIGIN.lngLat));

/** `from`, `to`: chỗ ngủ đêm trước và đêm đó; không có là Buôn Ma Thuột. */
export function dayRouteUrl(stops: Place[], from?: Place, to?: Place): { url: string; omitted: number } {
  // Kết thúc ở chính điểm cuối thì nó là đích, không phải điểm ghé.
  if (to && stops.at(-1)?.id === to.id) stops = stops.slice(0, -1);
  const used = stops.slice(0, MAX_WAYPOINTS);
  const end = (place?: Place) => (place ? param(place) : ll(BMT_ORIGIN.lngLat));
  const wp = used.map(target).join('|');
  const url =
    `https://www.google.com/maps/dir/?api=1&origin=${end(from)}&destination=${end(to)}` +
    `${wp ? `&waypoints=${encodeURIComponent(wp)}` : ''}&travelmode=driving`;
  return { url, omitted: stops.length - used.length };
}
