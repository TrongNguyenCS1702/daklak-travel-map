import { describe, it, expect } from 'vitest';
import { dayRouteUrl, placeUrl } from './mapsLink';
import type { Place } from '../data/types';

const mk = (i: number) => ({ id: `p${i}`, lngLat: [108 + i / 100, 12.5] }) as Place;

describe('mapsLink', () => {
  it('placeUrl uses lat,lng order', () => {
    expect(placeUrl({ lngLat: [108.1, 12.6] } as Place)).toBe(
      'https://www.google.com/maps/search/?api=1&query=12.6,108.1',
    );
  });
  it('dayRouteUrl starts and ends at bmt', () => {
    const { url, omitted } = dayRouteUrl([mk(1)]);
    expect(url).toContain('origin=12.6676,108.0381');
    expect(url).toContain('destination=12.6676,108.0381');
    expect(omitted).toBe(0);
  });
  it('dayRouteUrl caps waypoints at 9', () => {
    const { url, omitted } = dayRouteUrl(Array.from({ length: 11 }, (_, i) => mk(i)));
    const wp = decodeURIComponent(new URL(url).searchParams.get('waypoints')!);
    expect(wp.split('|')).toHaveLength(9);
    expect(omitted).toBe(2);
  });
});
