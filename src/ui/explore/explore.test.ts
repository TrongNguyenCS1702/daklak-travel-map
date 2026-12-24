import { describe, expect, it } from 'vitest';
import type { Place } from '../../data/types';
import { addToSlot, emptyPlan } from '../../lib/itinerary';
import { filterPlaces } from './filterPlaces';
import { slotOptions, suggestSlot, type SlotOption } from './slotOptions';

const place = (id: string, over: Partial<Place> = {}): Place => ({
  id, name: id, category: 'thien-nhien', tier: 'goi-y', cluster: 'ho-lak', lngLat: [108, 12.5],
  durationMin: 100, bestSlot: 'sang', why: '', tips: [], photos: [], sources: [], verifiedAt: '2026-12-24', ...over,
});

describe('filterPlaces', () => {
  const list = [
    place('a', { name: 'Hồ Lắk', tier: 'them' }),
    place('b', { name: 'Buôn Jun', category: 'buon-lang' }),
    place('c', { name: 'Quán Hồ', category: 'an-uong' }),
  ];
  const ids = (q: string, c: Place['category'][] = []) => filterPlaces(list, q, c).map((p) => p.id);
  it('searches without accents, combines with several categories, suggested places first', () => {
    expect(ids('')).toEqual(['b', 'c', 'a']);
    expect(ids('ho')).toEqual(['c', 'a']);
    expect(ids('ho', ['an-uong'])).toEqual(['c']);
    expect(ids('', ['an-uong', 'buon-lang'])).toEqual(['b', 'c']);
    expect(ids('xyz')).toEqual([]);
  });
});

describe('slotOptions', () => {
  const a = place('a');
  const b = place('b', { durationMin: 200 });
  const known = [a, b];
  const drive = () => 30;

  it('counts free time with driving, and whether the place fits once added', () => {
    const plan = addToSlot(emptyPlan(2), 'b', '1-sang');
    const options = slotOptions(plan, a, known, drive);
    expect(options).toHaveLength(6);
    // 240 - (30 lái + 200 chơi)
    expect(options[0]).toMatchObject({ key: '1-sang', freeMin: 10, count: 1, fits: false, current: false });
    expect(options[1]).toMatchObject({ key: '1-chieu', freeMin: 240, count: 0, fits: true });
    // Buổi cuối ngày cộng cả đường về: 30 + 100 + 30 = 160 <= 210.
    expect(options[2]).toMatchObject({ key: '1-toi', fits: true });
    const d = place('d', { durationMin: 160 });
    expect(slotOptions(plan, d, [...known, d], drive)[2].fits).toBe(false);
  });

  it('when nothing fits with the drive, does not preselect a full slot while another has the time', () => {
    const option = (key: string, freeMin: number) => ({ key, freeMin, count: 1, fits: false, current: false }) as SlotOption;
    const options = [option('1-sang', 0), option('1-chieu', 140), option('2-sang', 80), option('2-chieu', 60)];
    expect(suggestSlot(options, 'sang', 75)).toBe('2-sang');
    expect(suggestSlot(options, 'sang', 100)).toBe('1-chieu');
    expect(suggestSlot(options, 'bat-ky', 75)).toBe('1-chieu');
    expect(suggestSlot(options, 'sang', 500)).toBe('1-sang');
    expect(suggestSlot([{ ...option('1-sang', 90), current: true }, ...options.slice(1)], 'sang', 75)).toBe('2-sang');
  });
  it('suggests the best slot that fits, else any that fits, and never the current one', () => {
    const plan = addToSlot(emptyPlan(2), 'b', '1-sang');
    expect(suggestSlot(slotOptions(plan, a, known, drive), 'sang')).toBe('2-sang');
    expect(suggestSlot(slotOptions(plan, a, known, drive), 'bat-ky')).toBe('1-chieu');
    const moved = addToSlot(plan, 'a', '2-sang');
    expect(suggestSlot(slotOptions(moved, a, known, drive), 'sang')).toBe('1-chieu');
    expect(slotOptions(moved, a, known, drive)[3]).toMatchObject({ current: true, count: 0 });
    const long = place('e', { durationMin: 700 });
    expect(suggestSlot(slotOptions(emptyPlan(2), long, [long], drive), 'toi')).toBe('1-toi');
  });
});
