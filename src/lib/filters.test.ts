import { describe, expect, it } from 'vitest';
import { VISIBLE_PLACES } from '../data/places';
import type { Place } from '../data/types';
import { countIf, EDITOR_ORDER, filterBy, groupByArea, NO_FILTERS, relax, searchHints, sortPlaces, type Ctx, type Filters } from './filters';

const place = (id: string, over: Partial<Place> = {}): Place => ({
  id, name: id, category: 'thien-nhien', tier: 'goi-y', cluster: 'ho-lak', lngLat: [108, 12.5],
  durationMin: 60, bestSlot: 'sang', why: '', tips: [], photos: [], sources: [], verifiedAt: '2026-12-24', ...over,
});
const photo = [{ src: 'a.webp', credit: 'c', license: 'l', sourceUrl: 'u' }];
const minutes: Record<string, number> = { a: 30, b: 10, c: 15, d: 50, e: 5 };
const list = [
  place('a', { meals: ['trua'], category: 'an-uong' }),
  place('b', { goodFor: ['mien-phi'], category: 'ca-phe' }),
  place('c', { bestSlot: 'toi', coordPrecision: 'xa' }),
  place('d', { meals: ['toi'], goodFor: ['mien-phi', 'mua-mua'] }),
  place('e', { tier: 'them' }),
];
const ctx = (over: Partial<Ctx> = {}): Ctx => ({
  liked: new Set(), planned: new Set(), drive: (_from, to) => minutes[to] ?? 0, ...over,
});
const ids = (f: Partial<Filters>, q = '', c = ctx()) => filterBy(list, q, { ...NO_FILTERS, ...f }, c).map((p) => p.id);

describe('filterBy', () => {
  it('reads each need from the data and never guesses', () => {
    expect(ids({ needs: ['trua'] })).toEqual(['a']);
    expect(ids({ needs: ['mien-phi'] })).toEqual(['b', 'd']);
    expect(ids({ needs: ['toi'] })).toEqual(['c', 'd']);
    expect(ids({ needs: ['mua'] })).toEqual(['d']);
    expect(filterBy([...list, place('h', { goodFor: ['hoang-hon'] })], '', { ...NO_FILTERS, needs: ['hoang-hon'] }, ctx()).map((p) => p.id)).toEqual(['h']);
    // c chỉ biết tới xã: không nói được là trong 15 phút.
    expect(ids({ needs: ['gan'] })).toEqual(['b', 'e']);
    expect(ids({ needs: ['tim'] }, '', ctx({ liked: new Set(['e']) }))).toEqual(['e']);
    expect(ids({ needs: ['chua-lich'] }, '', ctx({ planned: new Set(['a', 'b', 'c']) }))).toEqual(['d', 'e']);
  });
  it('is AND across needs and the categories, OR inside categories, with search', () => {
    expect(ids({ categories: ['an-uong', 'ca-phe'] })).toEqual(['a', 'b']);
    expect(ids({ categories: ['an-uong', 'ca-phe'], needs: ['mien-phi'] })).toEqual(['b']);
    expect(ids({ needs: ['mien-phi', 'toi'] })).toEqual(['d']);
    expect(ids({ needs: ['mien-phi'] }, 'b')).toEqual(['b']);
  });
});

describe('counts and advice', () => {
  it('counts what a chip would leave', () => {
    const f: Filters = { categories: ['ca-phe'], needs: ['mien-phi'] };
    expect(countIf(list, '', f, ctx(), { need: 'trua' })).toBe(0);
    expect(countIf(list, '', f, ctx(), { category: 'thien-nhien' })).toBe(1);
  });
  it('offers to drop the filter that brings back the most', () => {
    const got = relax(list, '', { categories: [], needs: ['mien-phi', 'trua'] }, ctx())!;
    expect(got).toMatchObject({ label: 'Ăn trưa', count: 2, next: { needs: ['mien-phi'] } });
    expect(relax([], '', { categories: [], needs: ['mua'] }, ctx())).toBeNull();
  });
});

describe('sortPlaces', () => {
  const sorted = [
    place('lan', { tier: 'lan-sau', photos: photo }),
    place('ve', { tier: 'goi-y' }),
    place('anh', { tier: 'goi-y', photos: photo }),
    place('tim', { tier: 'goi-y' }),
    place('them', { tier: 'them', photos: photo }),
    place('xa', { tier: 'goi-y', photos: photo }),
  ];
  const far: Record<string, number> = { lan: 1, ve: 5, anh: 40, tim: 60, them: 2, xa: 70 };
  const drive = (from: string, to: string) => (from === 'bmt' ? far[to] : from === 'them' && to === 've' ? 1 : from === 'them' && to === 'xa' ? 3 : 90);
  const order = (key: 'nen' | 'bmt' | 'lich', c: Partial<Ctx> = {}) => sortPlaces(sorted, key, ctx({ drive, ...c })).map((p) => p.id);

  it('"Nên đi trước": tier, real photo, drive; hearts do not move anything', () => {
    const plain = ['anh', 'xa', 've', 'tim', 'them', 'lan'];
    expect(order('nen')).toEqual(plain);
    expect(order('nen', { liked: new Set(['tim']) })).toEqual(plain);
  });
  it('"Nên đi trước" opens with the editor list, in its order', () => {
    const got = sortPlaces([...sorted, place('dray-nur', { tier: 'lan-sau' }), place('ho-lak', { tier: 'them' })], 'nen', ctx({ drive: () => 1 }));
    expect(got.slice(0, 2).map((p) => p.id)).toEqual(['ho-lak', 'dray-nur']);
  });
  it('by drive from Buôn Ma Thuột', () => {
    expect(order('bmt')).toEqual(['lan', 'them', 've', 'anh', 'tim', 'xa']);
  });
  it('by the nearest planned place, planned ones last', () => {
    expect(order('lich', { planned: new Set(['them']) })).toEqual(['ve', 'xa', 'anh', 'tim', 'lan', 'them']);
  });
});

describe('searchHints', () => {
  it('knows the words people type, with or without accents', () => {
    expect(searchHints('mien phi')).toEqual(['mien-phi']);
    expect(searchHints('Buổi tối')).toEqual(['toi']);
    expect(searchHints('mưa')).toEqual(['mua']);
    expect(searchHints('an trua gan')).toEqual(['trua', 'gan']);
    expect(searchHints('mien')).toEqual([]);
    expect(searchHints('toilet ngan')).toEqual([]);
  });
});

describe('groupByArea', () => {
  it('keeps the list order, merges town and its outskirts', () => {
    const got = groupByArea([place('1'), place('2', { cluster: 'ven-bmt' }), place('3', { cluster: 'trung-tam' }), place('4')]);
    expect(got.map((g) => [g.name, g.places.map((p) => p.id)])).toEqual([
      ['Hồ Lắk', ['1', '4']],
      ['Buôn Ma Thuột', ['2', '3']],
    ]);
  });
});

describe('the editor list against the real data', () => {
  const real = sortPlaces(VISIBLE_PLACES, 'nen', ctx({ drive: () => 10 }));
  it('leads with three places that have a real photo', () => {
    expect(real.slice(0, 3).map((p) => p.id)).toEqual(['ho-lak', 'dray-nur', 'ako-dhong']);
    for (const p of real.slice(0, 3)) expect(p.photos.length).toBeGreaterThan(0);
  });
  it('names only places that exist and show', () => {
    for (const id of EDITOR_ORDER) expect(VISIBLE_PLACES.map((p) => p.id)).toContain(id);
  });
});

describe('evening and lunch filters', () => {
  const list = [
    place('hotel', { category: 'luu-tru', bestSlot: 'toi' }),
    place('bar', { category: 'ca-phe', bestSlot: 'toi' }),
    place('rice', { category: 'an-uong' }),
    place('lunch-cafe', { category: 'ca-phe', meals: ['trua'], dishes: ['Gà nướng'] }),
    place('coffee-only', { category: 'ca-phe', meals: ['trua'], dishes: ['Cà phê phin'] }),
    place('park', { meals: ['trua'] }),
  ];
  const found = (need: 'toi' | 'trua') => filterBy(list, '', { ...NO_FILTERS, needs: [need] }, ctx()).map((p) => p.id);

  it('never offers a place to sleep as an evening out', () => {
    expect(found('toi')).toEqual(['bar']);
  });

  it('counts for lunch only what serves it, as the plan does', () => {
    expect(found('trua')).toEqual(['rice', 'lunch-cafe']);
  });
});
