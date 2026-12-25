import { describe, expect, it } from 'vitest';
import { formatRoute, missingText, parseRoute, type Route } from './route';

const cases: [string, Route][] = [
  ['#/kham-pha', { area: 'kham-pha' }],
  ['#/kham-pha/ho-lak', { area: 'kham-pha', placeId: 'ho-lak' }],
  ['#/lich-trinh', { area: 'lich-trinh' }],
  ['#/lich-trinh/ngay-1', { area: 'lich-trinh', day: 1 }],
  ['#/lich-trinh/ngay-3', { area: 'lich-trinh', day: 3 }],
  ['#/lich-trinh/xep-giup', { area: 'lich-trinh', build: true }],
  ['#/cam-nang', { area: 'cam-nang' }],
  ['#/cam-nang/nha-dai', { area: 'cam-nang', sectionId: 'nha-dai' }],
  ['#/cam-nang/di-lai', { area: 'cam-nang', sectionId: 'di-lai' }],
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
    '#/chuan-bi/x',
    '#/kham-pha/ho-lak/x',
    '#culture-voi',
  ])('sends unknown %j to explore', (hash) => {
    expect(parseRoute(hash)).toEqual({ area: 'kham-pha' });
  });

  it('keeps an unknown guide section in the guide, on the list', () => {
    expect(parseRoute('#/cam-nang/khong-co')).toEqual({ area: 'cam-nang' });
  });

  it('takes a likes link as explore, without calling it a missing page', () => {
    expect(parseRoute('#t=abc')).toEqual({ area: 'kham-pha' });
    expect(missingText('#t=abc')).toBe('');
  });

  it('treats a shared plan link as the itinerary', () => {
    expect(parseRoute('#p=abc')).toEqual({ area: 'lich-trinh' });
  });
});

describe('màn Hôm nay', () => {
  it('reads and writes #/lich-trinh/hom-nay both ways', () => {
    expect(parseRoute('#/lich-trinh/hom-nay')).toEqual({ area: 'lich-trinh', today: true });
    expect(formatRoute({ area: 'lich-trinh', today: true })).toBe('#/lich-trinh/hom-nay');
    expect(missingText('#/lich-trinh/hom-nay')).toBe('');
  });
});
