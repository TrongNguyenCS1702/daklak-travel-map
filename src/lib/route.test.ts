import { describe, expect, it } from 'vitest';
import { formatRoute, parseRoute, type Route } from './route';

const cases: [string, Route][] = [
  ['#/kham-pha', { area: 'kham-pha' }],
  ['#/kham-pha/ho-lak', { area: 'kham-pha', placeId: 'ho-lak' }],
  ['#/lich-trinh', { area: 'lich-trinh' }],
  ['#/lich-trinh/ngay-1', { area: 'lich-trinh', day: 1 }],
  ['#/lich-trinh/ngay-3', { area: 'lich-trinh', day: 3 }],
  ['#/cam-nang', { area: 'cam-nang' }],
  ['#/cam-nang/nha-dai', { area: 'cam-nang', sectionId: 'nha-dai' }],
  ['#/chuan-bi', { area: 'chuan-bi' }],
];

describe('route', () => {
  it.each(cases)('parses and formats %s', (hash, route) => {
    expect(parseRoute(hash)).toEqual(route);
    expect(formatRoute(route)).toBe(hash);
  });

  it.each([
    '',
    '#',
    '#/',
    '#/khong-co',
    '#/kham-pha/khong-co',
    '#/lich-trinh/ngay-4',
    '#/lich-trinh/ho-lak',
    '#/cam-nang/khong-co',
    '#/chuan-bi/x',
    '#/kham-pha/ho-lak/x',
    '#culture-voi',
  ])('sends unknown %j to explore', (hash) => {
    expect(parseRoute(hash)).toEqual({ area: 'kham-pha' });
  });

  it('treats a shared plan link as the itinerary', () => {
    expect(parseRoute('#p=abc')).toEqual({ area: 'lich-trinh' });
  });
});
