import { BMT_ORIGIN, type Place } from '../data/types';
import matrixJson from '../data/driveMatrix.json';
import { PLACES } from '../data/places';
import { unpackMatrix } from './driveMatrixPack';

export interface DriveMatrix {
  generatedAt: string | null;
  minutes: Record<string, number>;
}

const R_KM = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

/** Haversine km × 1.35 ÷ 45 km/h, làm tròn lên bội số 5 phút. */
export function estimateMinutes(a: [number, number], b: [number, number]): number {
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  const km = 2 * R_KM * Math.asin(Math.sqrt(h));
  const minutes = ((km * 1.35) / 45) * 60;
  return Math.ceil(minutes / 5) * 5;
}

export const pairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function createDriveTime(matrix: DriveMatrix, places: Pick<Place, 'id' | 'lngLat'>[]) {
  const coords = new Map<string, [number, number]>(places.map((p) => [p.id, p.lngLat]));
  coords.set(BMT_ORIGIN.id, BMT_ORIGIN.lngLat);
  function driveMinutes(fromId: string, toId: string): number {
    if (fromId === toId) return 0;
    const v = matrix.minutes[pairKey(fromId, toId)];
    if (typeof v === 'number') return v;
    const a = coords.get(fromId);
    const b = coords.get(toId);
    return a && b ? estimateMinutes(a, b) : 0;
  }
  return { driveMinutes };
}

const defaultInstance = createDriveTime({ generatedAt: matrixJson.generatedAt, minutes: unpackMatrix(matrixJson) }, PLACES);
export const driveMinutes = defaultInstance.driveMinutes;
