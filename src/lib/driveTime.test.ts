import { describe, it, expect } from 'vitest';
import { createDriveTime, estimateMinutes } from './driveTime';
import type { Place } from '../data/types';

const mk = (id: string, lngLat: [number, number]) => ({ id, lngLat }) as Place;
const places = [mk('a', [108.04466, 12.67981]), mk('dray', [108.0, 12.5]), mk('far', [108.2, 12.9])];

describe('driveTime', () => {
  it('driveMinutes returns 0 for same id', () => {
    const { driveMinutes } = createDriveTime({ generatedAt: null, minutes: {} }, places);
    expect(driveMinutes('a', 'a')).toBe(0);
  });

  it('driveMinutes uses matrix value when present', () => {
    const { driveMinutes } = createDriveTime({ generatedAt: 'x', minutes: { 'a|dray': 35 } }, places);
    expect(driveMinutes('a', 'dray')).toBe(35);
    expect(driveMinutes('dray', 'a')).toBe(35);
  });

  it('driveMinutes falls back to estimateMinutes when pair missing', () => {
    const { driveMinutes } = createDriveTime({ generatedAt: null, minutes: {} }, places);
    expect(driveMinutes('a', 'far')).toBe(estimateMinutes(places[0].lngLat, places[2].lngLat));
    expect(driveMinutes('bmt', 'dray')).toBeGreaterThan(0);
  });

  it('estimateMinutes rounds up to 5 and BMT->Dray Nur is 35-50', () => {
    const m = estimateMinutes([108.04466, 12.67981], [108.0, 12.5]);
    expect(m).toBeGreaterThanOrEqual(35);
    expect(m).toBeLessThanOrEqual(50);
    expect(m % 5).toBe(0);
  });
});
