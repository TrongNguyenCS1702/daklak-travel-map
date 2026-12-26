import { describe, expect, it } from 'vitest';
import { PLACES } from '../data/places';
import type { Place } from '../data/types';
import { driveMinutes } from '../lib/driveTime';
import { groupByArea } from '../lib/filters';
import { fmtMinutes } from '../lib/format';
import { buildPins, clusterName, shortName, stopText, type PinInput } from './clusters';

const place = (id: string, x: number, y: number, over: Partial<Place> = {}): Place =>
  ({ id, name: id.toUpperCase(), category: 'thien-nhien', tier: 'goi-y', cluster: 'trung-tam', lngLat: [x, y], ...over }) as Place;

/** Phép chiếu giả: lngLat chính là toạ độ px. */
const run = (places: Place[], over: Partial<PinInput> = {}) =>
  buildPins({
    places,
    stops: [],
    mode: 'kham-pha',
    activeDay: null,
    zoom: 10,
    selectedId: null,
    focusedId: null,
    project: ([x, y]) => ({ x, y }),
    size: { width: 1000, height: 800 },
    drive: () => 15,
    ...over,
  });
const byIds = (pins: ReturnType<typeof run>) => pins.map((p) => [...p.ids].sort().join('+')).sort();

describe('grouping below zoom 9.3 (explore)', () => {
  const places = [
    place('a', 100, 100),
    place('b', 400, 400, { cluster: 'ven-bmt' }),
    place('c', 600, 100, { cluster: 'ho-lak' }),
    place('d', 700, 200, { cluster: 'ho-lak' }),
    place('e', 800, 600, { cluster: 'tay-bac-buon-don' }),
    place('far', 900, 700, { cluster: 'xa' }),
    place('far2', 950, 750, { cluster: 'xa' }),
  ];

  it('groups by region, joining trung-tam and ven-bmt, never the far ones', () => {
    const pins = run(places, { zoom: 9 });
    expect(byIds(pins)).toEqual(['a+b', 'c+d', 'e', 'far', 'far2']);
    const bmt = pins.find((p) => p.ids.includes('a'))!;
    expect(bmt).toMatchObject({ kind: 'cluster', text: '2', name: 'Buôn Ma Thuột', sub: 'trong 15 phút' });
    expect(bmt.lngLat).toEqual([250, 250]);
    expect(pins.find((p) => p.ids.includes('c'))).toMatchObject({ name: 'Hồ Lắk', sub: '15 phút' });
    expect(pins.find((p) => p.ids.includes('e'))).toMatchObject({ kind: 'place', name: 'E', text: '' });
  });

  it('never groups the selected or focused place', () => {
    expect(byIds(run(places, { zoom: 9, selectedId: 'a' }))).toContain('a');
    const pins = run(places, { zoom: 9, focusedId: 'c' });
    expect(pins.find((p) => p.ids.join() === 'c')).toMatchObject({ focused: true });
  });
});

describe('grouping from zoom 9.3', () => {
  it('groups pins whose centres are under 40px apart', () => {
    const places = [place('a', 100, 100), place('b', 130, 100), place('c', 141, 100)];
    expect(byIds(run(places))).toEqual(['a+b', 'c']);
  });

  it('merges same-day stops into one wide pin with their numbers', () => {
    const places = [place('a', 100, 100), place('b', 110, 100)];
    const pins = run(places, { stops: [{ day: 1, id: 'b', order: 3 }, { day: 1, id: 'a', order: 2 }] });
    expect(pins).toHaveLength(1);
    expect(pins[0]).toMatchObject({ day: 1, text: '2, 3', wide: true, name: 'A, B' });
  });

  it('keeps different days and unplanned places apart and nudges them to 40px', () => {
    const places = [place('a', 100, 100), place('b', 105, 100), place('c', 110, 100)];
    const pins = run(places, { stops: [{ day: 1, id: 'a', order: 1 }, { day: 2, id: 'b', order: 1 }] });
    expect(pins).toHaveLength(3);
    const xs = pins.map((p) => p.lngLat[0] + p.offsetX).sort((a, b) => a - b);
    expect(xs[1] - xs[0]).toBeGreaterThanOrEqual(40);
    expect(xs[2] - xs[1]).toBeGreaterThanOrEqual(40);
  });

  it('names only the biggest cluster of a region after the region', () => {
    const places = [place('a', 100, 100), place('b', 110, 100), place('c', 120, 100), place('d', 300, 100), place('e', 310, 100)];
    const pins = run(places, { zoom: 10 });
    expect(byIds(pins)).toEqual(['a+b+c', 'd+e']);
    expect(pins.map((p) => [p.name, p.sub])).toEqual([
      ['Buôn Ma Thuột', 'trong 15 phút'],
      ['D', 'và 1 điểm nữa'],
    ]);
  });

  it('gives the bigger selected pin more room', () => {
    const pins = run([place('a', 100, 100), place('b', 105, 100)], { selectedId: 'a' });
    const x = (id: string) => pins.find((p) => p.ids[0] === id)!;
    expect(Math.abs(x('b').lngLat[0] + x('b').offsetX - 100 - x('a').offsetX)).toBeGreaterThanOrEqual(49);
  });

  it('stops grouping at street level', () => {
    const places = [place('a', 100, 100), place('b', 110, 100)];
    expect(run(places, { zoom: 16.2 })).toHaveLength(2);
  });
});

describe('which places get a pin', () => {
  it('skips commune-level coordinates but keeps road-level ones', () => {
    const places = [place('a', 100, 100, { coordPrecision: 'xa' }), place('b', 300, 300, { coordPrecision: 'duong' })];
    expect(byIds(run(places))).toEqual(['b']);
  });

  it('carries the unverified flag and the category icon', () => {
    const [pin] = run([place('a', 100, 100, { unverified: true, category: 'ca-phe' })]);
    expect(pin).toMatchObject({ unverified: true, category: 'ca-phe', day: null });
  });

  it('plan mode shows only stops, and only the active day', () => {
    const places = [place('a', 100, 100), place('b', 300, 300), place('c', 500, 500)];
    const stops = [{ day: 1 as const, id: 'a', order: 1 }, { day: 2 as const, id: 'b', order: 1 }];
    expect(byIds(run(places, { mode: 'lich-trinh', stops }))).toEqual(['a', 'b']);
    expect(byIds(run(places, { mode: 'lich-trinh', stops, activeDay: 2 }))).toEqual(['b']);
  });
});

describe('low-tier dots', () => {
  const filler = Array.from({ length: 14 }, (_, i) => place(`f${i}`, 100 + i * 60, 600));
  const low = place('low', 100, 100, { tier: 'them' });
  const find = (pins: ReturnType<typeof run>) => pins.find((p) => p.ids.includes('low'))!;

  it('shows "them" and "lan-sau" places as unlabelled dots below zoom 10.5', () => {
    expect(find(run([low, ...filler]))).toMatchObject({ dot: true, label: null, offsetX: 0 });
    expect(find(run([{ ...low, tier: 'lan-sau' }, ...filler])).dot).toBe(true);
    expect(find(run([low, ...filler], { zoom: 10.5 })).dot).toBe(false);
  });

  it('keeps a pin when selected, planned, merged or in a short filtered list', () => {
    expect(find(run([low, ...filler], { selectedId: 'low' })).dot).toBe(false);
    expect(find(run([low, ...filler], { stops: [{ day: 1, id: 'low', order: 1 }] })).dot).toBe(false);
    expect(find(run([low, place('near', 110, 100), ...filler])).dot).toBe(false);
    expect(find(run([low, ...filler.slice(1)])).dot).toBe(false);
  });

  it('does not push a suggested pin aside', () => {
    const pins = run([low, place('goi', 135, 100), ...filler], { zoom: 9, mode: 'kham-pha' });
    expect(pins.find((p) => p.ids[0] === 'goi')?.offsetX ?? 0).toBe(0);
  });
});

describe('labels', () => {
  it('puts the name on the right, or on the left near the right edge', () => {
    const pins = run([place('a', 100, 100), place('b', 950, 300)]);
    expect(pins.find((p) => p.ids[0] === 'a')!.label).toBe('phai');
    expect(pins.find((p) => p.ids[0] === 'b')!.label).toBe('trai');
  });

  const crowded = [place('aaaaaaaaaa', 500, 300), place('bbbbbbbbbb', 545, 300), place('cccccccccc', 455, 300)];

  it('drops the name below when both sides are taken', () => {
    const pins = run(crowded);
    expect(pins.find((p) => p.ids[0] === 'aaaaaaaaaa')!.label).toBe('duoi');
  });

  it('hides a name that would cover another pin wherever it went', () => {
    const pins = run([...crowded, place('dddddddddd', 500, 340)]);
    expect(pins.find((p) => p.ids[0] === 'aaaaaaaaaa')!.label).toBeNull();
  });

  it('names a tapped cluster for the list chip', () => {
    const places = [place('a', 0, 0), place('b', 0, 0, { cluster: 'ven-bmt' }), place('c', 0, 0, { cluster: 'ho-lak' })];
    expect(clusterName(['a', 'b'], places)).toBe('Buôn Ma Thuột');
    expect(clusterName(['c', 'a'], places)).toBe('C');
  });

  it('shortens names and compresses runs of numbers', () => {
    expect(shortName('Buôn Jun (nhà dài M’Nông)')).toBe('Buôn Jun');
    expect(shortName('Hồ Lắk: thuyền độc mộc')).toBe('Hồ Lắk');
    expect(stopText([3, 2])).toBe('2, 3');
    expect(stopText([1, 2, 3, 4])).toBe('1–4');
    expect(stopText([1, 3, 5])).toBe('1…5');
  });
});

describe('hearted places and dots', () => {
  const at = (id: string, x: number) => ({
    id, name: id, category: 'ca-phe' as const, tier: 'them' as const, cluster: 'xa' as const, lngLat: [x, 100] as [number, number],
    durationMin: 60, bestSlot: 'sang' as const, why: '', tips: [], photos: [], sources: [], verifiedAt: '2026-12-24',
  });
  const places = Array.from({ length: 16 }, (_, i) => at(`p${i}`, 60 * i));
  const pins = (over: Partial<Parameters<typeof buildPins>[0]> = {}) =>
    buildPins({
      places, stops: [], mode: 'kham-pha', activeDay: null, zoom: 10, selectedId: null, focusedId: null,
      project: ([x, y]) => ({ x, y }), size: { width: 960, height: 600 }, drive: () => 10, ...over,
    });
  const dot = (list: ReturnType<typeof buildPins>, id: string) => list.find((p) => p.ids[0] === id)!.dot;

  it('a hearted low-tier place is a full post, a forced one stays a dot', () => {
    expect(dot(pins(), 'p1')).toBe(true);
    expect(dot(pins({ liked: ['p1'] }), 'p1')).toBe(false);
    expect(dot(pins({ dots: ['p1'], places: places.slice(0, 3) }), 'p1')).toBe(true);
  });

  it('a hidden name near the right edge opens to the left', () => {
    const list = pins();
    expect(list.find((p) => p.ids[0] === 'p15')!.flip).toBe(true);
    expect(list.find((p) => p.ids[0] === 'p1')!.flip).toBeUndefined();
  });

  it('never groups a forced dot into a numbered post', () => {
    const close = [at('a', 100), at('b', 101), at('c', 102)];
    for (const zoom of [8, 10]) {
      const list = pins({ places: close, zoom, dots: ['a', 'b', 'c'] });
      expect(list.map((p) => [p.kind, p.dot])).toEqual(Array(3).fill(['place', true]));
    }
  });
});

describe('region labels on the real data', () => {
  const namesakes = { 'Thác Dray Nur': 'dray-nur', 'Hồ Lắk': 'ho-lak', 'Buôn Đôn': 'cau-treo-buon-don' };
  const drive = (id: string) => driveMinutes('bmt', id);
  const labels = (places: Place[]) =>
    new Map(run(places, { zoom: 9, drive, project: ([x, y]) => ({ x: x * 1000, y: y * 1000 }) }).map((p) => [p.name, p.sub]));

  it('states the drive to the place the region is named after, not to its nearest point', () => {
    const got = labels(PLACES);
    for (const [name, id] of Object.entries(namesakes)) expect(got.get(name), name).toBe(fmtMinutes(drive(id)));
  });

  it('keeps that time when the namesake is filtered off the map', () => {
    const gone = new Set(Object.values(namesakes));
    const got = labels(PLACES.filter((p) => !gone.has(p.id)));
    for (const [name, id] of Object.entries(namesakes)) expect(got.get(name), name).toBe(fmtMinutes(drive(id)));
  });
});

describe('region times', () => {
  it('are written like every other length of time', () => {
    const [pin] = run([place('a', 1, 1, { cluster: 'ven-bmt' }), place('b', 2, 2, { cluster: 'ven-bmt' })], { zoom: 9, drive: () => 80 });
    expect(pin.sub).toBe('trong 1 giờ 20');
  });
});

describe('the count on a region', () => {
  it('matches the compact list, places without an exact spot included', () => {
    const shown = PLACES.filter((p) => !p.hidden);
    const pins = run(shown, { zoom: 9, project: ([x, y]) => ({ x: x * 1000, y: y * 1000 }) });
    const groups = new Map(groupByArea(shown).map((g) => [g.name, g.places.length]));
    for (const [pinName, listName] of [['Hồ Lắk', 'Hồ Lắk'], ['Buôn Đôn', 'Buôn Đôn'], ['Thác Dray Nur', 'Phía thác Dray Nur'], ['Buôn Ma Thuột', 'Buôn Ma Thuột']]) {
      const pin = pins.find((p) => p.name === pinName)!;
      expect([pin.ids.length, pin.text], pinName).toEqual([groups.get(listName), String(groups.get(listName))]);
    }
  });
});
