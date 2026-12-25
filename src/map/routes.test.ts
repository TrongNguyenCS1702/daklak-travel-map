import { describe, expect, it } from 'vitest';
import type { Place } from '../data/types';
import { BMT_ORIGIN } from '../data/types';
import { PLACES } from '../data/places';
import routeLines from '../data/routeLines.json';
import { packRoutes, routeLookup, type PackedRoutes } from './routePack';
import { dayLegs, routeFeatures } from './routes';

const place = (id: string, x: number, over: Partial<Place> = {}): Place =>
  ({ id, category: 'thien-nhien', lngLat: [x, 12], ...over }) as Place;
const places = [place('a', 108.1), place('z', 108.2), place('camp', 108.3, { category: 'luu-tru' })];
const stop = (day: 1 | 2 | 3, id: string, order: number) => ({ day, id, order });

describe('day legs', () => {
  it('leaves from Buôn Ma Thuột, follows the order and comes back', () => {
    expect(dayLegs([stop(1, 'z', 2), stop(1, 'a', 1)], places)).toEqual([
      { day: 1, from: 'bmt', to: 'a' },
      { day: 1, from: 'a', to: 'z' },
      { day: 1, from: 'z', to: 'bmt' },
    ]);
  });

  it('sleeps at a camp and starts there next morning', () => {
    expect(dayLegs([stop(1, 'camp', 1), stop(2, 'a', 1)], places)).toEqual([
      { day: 1, from: 'bmt', to: 'camp' },
      { day: 2, from: 'camp', to: 'a' },
      { day: 2, from: 'a', to: 'bmt' },
    ]);
  });
});

describe('route features', () => {
  const via: [number, number] = [108.15, 12.5];
  const lines = routeLookup(packRoutes({ 'a|bmt': [[108.1, 12], via, BMT_ORIGIN.lngLat] }));

  it('uses the stored road, reversed when travelling the other way', () => {
    const [out, back] = routeFeatures([stop(1, 'a', 1)], places, lines).features;
    expect(out.properties).toEqual({ day: 1, thang: false });
    expect(out.geometry.coordinates).toEqual([BMT_ORIGIN.lngLat, via, [108.1, 12]]);
    expect(back.geometry.coordinates).toEqual([[108.1, 12], via, BMT_ORIGIN.lngLat]);
  });

  it('draws nothing to a place known only down to the commune', () => {
    const vague = [...places, place('v', 108.4, { coordPrecision: 'xa' })];
    const out = routeFeatures([stop(1, 'a', 1), stop(1, 'v', 2), stop(1, 'z', 3)], vague, lines).features;
    expect(out.map((f) => f.geometry.coordinates.at(-1))).toEqual([[108.1, 12], BMT_ORIGIN.lngLat]);
    expect(out).toHaveLength(2);
  });

  it('draws a straight flagged line for a missing pair', () => {
    const f = routeFeatures([stop(2, 'z', 1)], places, lines).features[0];
    expect(f.properties).toEqual({ day: 2, thang: true });
    expect(f.geometry.coordinates).toEqual([BMT_ORIGIN.lngLat, [108.2, 12]]);
  });
});

describe('shipped route data', () => {
  const road = routeLookup(routeLines as PackedRoutes);
  const shown = PLACES.filter((p) => !p.hidden && p.coordPrecision !== 'xa');

  it('has a road from Buôn Ma Thuột to every place with a usable position', () => {
    expect(shown.filter((p) => !road('bmt', p.id)).map((p) => p.id)).toEqual([]);
  });

  it('draws every road from one pin to the other', () => {
    const at = new Map([[BMT_ORIGIN.id as string, BMT_ORIGIN.lngLat], ...shown.map((p) => [p.id, p.lngLat] as const)]);
    let roads = 0;
    for (const from of at.keys()) {
      for (const to of at.keys()) {
        const line = from < to && road(from, to);
        if (!line) continue;
        roads++;
        for (const [end, id] of [[line[0], from], [line.at(-1)!, to]] as const) {
          expect(Math.abs(end[0] - at.get(id)![0]), `${from}|${to}`).toBeLessThan(2e-5);
          expect(Math.abs(end[1] - at.get(id)![1]), `${from}|${to}`).toBeLessThan(2e-5);
        }
      }
    }
    expect(roads).toBeGreaterThan(1800);
  });

  it('stays small enough to keep on the phone', () => {
    expect(JSON.stringify(routeLines).length).toBeLessThan(200_000);
  });
});
