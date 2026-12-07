import { BMT_ORIGIN, type Place } from '../data/types';

const MAX_WAYPOINTS = 9;
const ll = ([lng, lat]: [number, number]) => `${lat},${lng}`;

export function placeUrl(place: Place): string {
  return `https://www.google.com/maps/search/?api=1&query=${ll(place.lngLat)}`;
}

export function dayRouteUrl(stops: Place[]): { url: string; omitted: number } {
  const used = stops.slice(0, MAX_WAYPOINTS);
  const bmt = ll(BMT_ORIGIN.lngLat);
  const wp = used.map((p) => ll(p.lngLat)).join('|');
  const url =
    `https://www.google.com/maps/dir/?api=1&origin=${bmt}&destination=${bmt}` +
    `${wp ? `&waypoints=${encodeURIComponent(wp)}` : ''}&travelmode=driving`;
  return { url, omitted: stops.length - used.length };
}
