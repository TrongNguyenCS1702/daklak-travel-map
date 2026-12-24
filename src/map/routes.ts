/** Đường đi trong lịch: chặng của từng ngày và hình đường (tính sẵn lúc build bằng scripts/build-route-lines.ts). */
import { BMT_ORIGIN, type Place } from '../data/types';
import type { Day, Stop } from './clusters';
import { decodeLine } from './polyline';

type LngLat = [number, number];
export interface Leg { day: Day; from: string; to: string }
export interface RouteFeature {
  type: 'Feature';
  /** `thang`: chưa có đường thật, chỉ nối thẳng. */
  properties: { day: Day; thang: boolean };
  geometry: { type: 'LineString'; coordinates: LngLat[] };
}
export interface RouteCollection { type: 'FeatureCollection'; features: RouteFeature[] }

/** Mỗi ngày đi từ BMT, qua các điểm theo thứ tự rồi quay về; ngủ lại ở chỗ lưu trú thì sáng sau đi từ đó. */
export function dayLegs(stops: Stop[], places: Place[]): Leg[] {
  const byId = new Map(places.map((p) => [p.id, p]));
  const legs: Leg[] = [];
  let night: string = BMT_ORIGIN.id;
  for (const day of [1, 2, 3] as const) {
    const ids = stops
      .filter((s) => s.day === day && byId.has(s.id))
      .sort((a, b) => a.order - b.order)
      .map((s) => s.id);
    if (!ids.length) continue;
    const sleep = byId.get(ids[ids.length - 1])!.category === 'luu-tru';
    const path = [night, ...ids, ...(sleep ? [] : [BMT_ORIGIN.id])];
    path.slice(1).forEach((to, i) => legs.push({ day, from: path[i], to }));
    night = sleep ? ids[ids.length - 1] : BMT_ORIGIN.id;
  }
  return legs;
}

export function routeFeatures(stops: Stop[], places: Place[], lines: Record<string, string>): RouteCollection {
  const at = new Map<string, LngLat>(places.map((p) => [p.id, p.lngLat]));
  at.set(BMT_ORIGIN.id, BMT_ORIGIN.lngLat);
  // Toạ độ chỉ đúng tới xã thì không có cột, cũng không vẽ đường chỉ vào một chỗ đoán.
  const vague = new Set(places.filter((p) => p.coordPrecision === 'xa').map((p) => p.id));
  const legs = dayLegs(stops, places).filter((l) => !vague.has(l.from) && !vague.has(l.to));
  const features = legs.map(({ day, from, to }): RouteFeature => {
    const reversed = from > to;
    const stored = lines[reversed ? `${to}|${from}` : `${from}|${to}`];
    const coordinates = stored ? decodeLine(stored) : [at.get(from)!, at.get(to)!];
    if (stored && reversed) coordinates.reverse();
    return { type: 'Feature', properties: { day, thang: !stored }, geometry: { type: 'LineString', coordinates } };
  });
  return { type: 'FeatureCollection', features };
}
