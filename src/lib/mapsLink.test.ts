import { describe, it, expect } from 'vitest';
import { dayRouteUrl, directionsUrl, HOME_DIRECTIONS_URL, placeUrl } from './mapsLink';
import { PLACES } from '../data/places';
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
    expect(url).toContain('origin=12.67981,108.04466');
    expect(url).toContain('destination=12.67981,108.04466');
    expect(omitted).toBe(0);
  });
  it('dayRouteUrl caps waypoints at 9', () => {
    const { url, omitted } = dayRouteUrl(Array.from({ length: 11 }, (_, i) => mk(i)));
    const wp = decodeURIComponent(new URL(url).searchParams.get('waypoints')!);
    expect(wp.split('|')).toHaveLength(9);
    expect(omitted).toBe(2);
  });
});

describe('mapsLink: điểm chưa rõ toạ độ', () => {
  const rough = {
    ...mk(1),
    name: 'Cốm Camp',
    address: '242 Thôn 13, xã Hoà Khánh',
    coordPrecision: 'xa',
  } as Place;
  const query = 'Cốm Camp, 242 Thôn 13, xã Hoà Khánh, Đắk Lắk';

  it('placeUrl searches by name and address', () => {
    expect(new URL(placeUrl(rough)).searchParams.get('query')).toBe(query);
    expect(placeUrl({ ...rough, coordPrecision: 'duong' })).not.toContain('12.5');
  });
  it('dayRouteUrl mixes text and coordinates', () => {
    const { url } = dayRouteUrl([mk(2), rough]);
    expect(new URL(url).searchParams.get('waypoints')).toBe(`12.5,108.02|${query}`);
  });
});

describe('mapsLink: nơi phải đi thuyền', () => {
  const boat = PLACES.filter((p) => ['lak-tented-camp', 'y-lak-restaurant'].includes(p.id));
  const pier = '12.417,108.1785';

  it('cả hai điểm ghi chỗ đón thuyền', () => {
    expect(boat.map((p) => p.board)).toEqual(
      Array(2).fill({ lngLat: [108.1785, 12.417], label: 'chỗ đón thuyền ở thị trấn Liên Sơn' }),
    );
  });
  it('Chỉ đường và đường cả ngày tới chỗ đón thuyền, không tới ghim bên kia hồ', () => {
    for (const p of boat) expect(new URL(placeUrl(p)).searchParams.get('query')).toBe(pier);
    const { url } = dayRouteUrl([mk(2), boat[1]]);
    expect(new URL(url).searchParams.get('waypoints')).toBe(`12.5,108.02|${pier}`);
  });
});

describe('directionsUrl', () => {
  it('starts navigation from where the phone is, with the same target as placeUrl', () => {
    for (const patch of [{}, { coordPrecision: 'xa' as const, address: 'Xã Ea Huar' }, { board: { lngLat: [108.1, 12.4] as [number, number], label: 'thuyền' } }]) {
      const place = { ...PLACES[0], ...patch };
      const query = placeUrl(place).split('query=')[1];
      expect(directionsUrl(place)).toBe(
        `https://www.google.com/maps/dir/?api=1&destination=${query}&travelmode=driving&dir_action=navigate`,
      );
    }
    expect(HOME_DIRECTIONS_URL).toContain('destination=12.67981,108.04466&');
  });
});
