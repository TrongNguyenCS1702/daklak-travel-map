/** Đường đi trong lịch: chặng của từng ngày và hình đường (tính sẵn lúc build bằng scripts/build-route-lines.ts). */
import { BMT_ORIGIN, type Place } from '../data/types';
import { dayChain } from '../lib/dayEnds';
import type { Day, Stop } from './clusters';

type LngLat = [number, number];
export interface Leg { day: Day; from: string; to: string }
export interface RouteFeature {
  type: 'Feature';
  /** `thang`: chưa có đường thật, chỉ nối thẳng. */
  properties: { day: Day; thang: boolean };
  geometry: { type: 'LineString'; coordinates: LngLat[] };
}
export interface RouteCollection { type: 'FeatureCollection'; features: RouteFeature[] }

/** Mỗi ngày đi từ đâu về đâu theo `dayChain`, qua các điểm theo thứ tự; lịch và Hôm nay tính cùng cách. */
export function dayLegs(stops: Stop[], places: Place[]): Leg[] {
  const byId = new Map(places.map((p) => [p.id, p]));
  const days = ([1, 2, 3] as const).map((day) =>
    stops.filter((s) => s.day === day && byId.has(s.id)).sort((a, b) => a.order - b.order),
  );
  const ends = dayChain(days, (id) => byId.get(id)!.category === 'luu-tru');
  return days.flatMap((list, i) => {
    if (!list.length) return [];
    const { from, to } = ends[i];
    const ids = list.map((s) => s.id);
    const path = [from, ...ids, ...(to === ids[ids.length - 1] ? [] : [to])];
    return path.slice(1).map((next, j): Leg => ({ day: (i + 1) as Day, from: path[j], to: next }));
  });
}

/** `road`: đường đã tính sẵn giữa hai điểm (`routeLookup`); không có thì nối thẳng. */
export function routeFeatures(stops: Stop[], places: Place[], road: (from: string, to: string) => LngLat[] | undefined): RouteCollection {
  const at = new Map<string, LngLat>(places.map((p) => [p.id, p.lngLat]));
  at.set(BMT_ORIGIN.id, BMT_ORIGIN.lngLat);
  // Toạ độ chỉ đúng tới xã thì không có cột, cũng không vẽ đường chỉ vào một chỗ đoán.
  const vague = new Set(places.filter((p) => p.coordPrecision === 'xa').map((p) => p.id));
  const legs = dayLegs(stops, places).filter((l) => !vague.has(l.from) && !vague.has(l.to));
  const features = legs.map(({ day, from, to }): RouteFeature => {
    const stored = road(from, to);
    const coordinates = stored ?? [at.get(from)!, at.get(to)!];
    return { type: 'Feature', properties: { day, thang: !stored }, geometry: { type: 'LineString', coordinates } };
  });
  return { type: 'FeatureCollection', features };
}
