import { BMT_ORIGIN, type Place } from '../data/types';

const MAX_WAYPOINTS = 9;
const ll = ([lng, lat]: [number, number]) => `${lat},${lng}`;

/** Toạ độ chưa chắc thì để Google Maps tìm theo tên và địa chỉ. */
function target(place: Place): string {
  if (!place.coordPrecision) return ll(place.lngLat);
  const where = place.address ?? '';
  const province = /Đắk Lắk|Buôn Ma Thuột/.test(where) ? '' : 'Đắk Lắk';
  return [place.name, where, province].filter(Boolean).join(', ');
}

export function placeUrl(place: Place): string {
  const t = target(place);
  const query = place.coordPrecision ? encodeURIComponent(t) : t;
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

export function dayRouteUrl(stops: Place[]): { url: string; omitted: number } {
  const used = stops.slice(0, MAX_WAYPOINTS);
  const bmt = ll(BMT_ORIGIN.lngLat);
  const wp = used.map(target).join('|');
  const url =
    `https://www.google.com/maps/dir/?api=1&origin=${bmt}&destination=${bmt}` +
    `${wp ? `&waypoints=${encodeURIComponent(wp)}` : ''}&travelmode=driving`;
  return { url, omitted: stops.length - used.length };
}
