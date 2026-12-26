import { describe, expect, it } from 'vitest';
import type { Place } from '../../data/types';
import { addToSlot, emptyPlan } from '../../lib/itinerary';
import { VISIBLE_PLACES } from '../../data/places';
import { dayHealth } from '../../lib/daySummary';
import { DEFAULT_PLANS } from '../../lib/defaultPlans';
import { driveMinutes } from '../../lib/driveTime';
import { activeSlotKeys, placeAt, type Plan } from '../../lib/itinerary';
import { addBeforeSunset, isSunsetSpot } from '../../lib/sunset';
import { slotOptions, suggestSlot, type SlotOption } from './slotOptions';

const place = (id: string, over: Partial<Place> = {}): Place => ({
  id, name: id, category: 'thien-nhien', tier: 'goi-y', cluster: 'ho-lak', lngLat: [108, 12.5],
  durationMin: 100, bestSlot: 'sang', why: '', tips: [], photos: [], sources: [], verifiedAt: '2026-12-24', ...over,
});

describe('slotOptions', () => {
  const a = place('a');
  const b = place('b', { durationMin: 200 });
  const known = [a, b];
  const drive = () => 30;

  it('counts free time with driving, and whether the place fits once added', () => {
    const plan = addToSlot(emptyPlan(2), 'b', '1-sang');
    const options = slotOptions(plan, a, known, drive);
    expect(options).toHaveLength(8);
    // 240 - (30 lái + 200 chơi + 30 về, vì cả ngày mới có buổi sáng)
    expect(options[0]).toMatchObject({ key: '1-sang', freeMin: -20, count: 1, fits: false, clean: false, addedMin: 30, current: false });
    expect(options[2]).toMatchObject({ key: '1-chieu', freeMin: 270, count: 0, fits: true });
    // Buổi cuối ngày cộng cả đường về: 18:00 + 100 + 30, chưa tới 21:30.
    expect(options[3]).toMatchObject({ key: '1-toi', fits: true });
    const d = place('d', { durationMin: 190 });
    expect(slotOptions(plan, d, [...known, d], drive)[3].fits).toBe(false);
  });

  it('when nothing fits with the drive, does not preselect a full slot while another has the time', () => {
    const option = (key: string, freeMin: number) => ({ key, freeMin, count: 1, fits: false, clean: false, addedMin: 0, current: false }) as SlotOption;
    const options = [option('1-sang', 0), option('1-chieu', 140), option('2-sang', 80), option('2-chieu', 60)];
    expect(suggestSlot(options, 'sang', 75)).toBe('2-sang');
    expect(suggestSlot(options, 'sang', 100)).toBe('1-chieu');
    expect(suggestSlot(options, 'bat-ky', 75)).toBe('1-chieu');
    expect(suggestSlot(options, 'sang', 500)).toBe('2-sang');
    expect(suggestSlot([{ ...option('1-sang', 90), current: true }, ...options.slice(1)], 'sang', 75)).toBe('2-sang');
  });
  it('suggests the best slot that fits, else any that fits, and never the current one', () => {
    const plan = addToSlot(emptyPlan(2), 'b', '1-sang');
    expect(suggestSlot(slotOptions(plan, a, known, drive), 'sang')).toBe('2-sang');
    expect(suggestSlot(slotOptions(plan, a, known, drive), 'bat-ky')).toBe('1-chieu');
    const moved = addToSlot(plan, 'a', '2-sang');
    expect(suggestSlot(slotOptions(moved, a, known, drive), 'sang')).toBe('1-chieu');
    expect(slotOptions(moved, a, known, drive)[4]).toMatchObject({ current: true, count: 0 });
    const long = place('e', { durationMin: 700 });
    expect(suggestSlot(slotOptions(emptyPlan(2), long, [long], drive), 'toi')).toBe('1-toi');
  });
});

describe('a place that is shut at that time', () => {
  // 16/1/2027 là thứ Bảy, ngày 3 là thứ Hai.
  const museum = place('m', {
    durationMin: 60,
    open: [{ from: '07:00', to: '17:00', days: [0, 2, 3, 4, 5, 6] }],
  });
  const options = slotOptions({ ...emptyPlan(3), startDate: '2027-01-16' }, museum, [museum], () => 20);
  const shut = Object.fromEntries(options.map((o) => [o.key, o.shut]));

  it('says so on the cell: closed that day, closed by then', () => {
    expect([shut['1-sang'], shut['1-chieu']]).toEqual([undefined, undefined]);
    expect(shut['1-toi']).toBe('Đóng 17:00');
    expect([shut['3-sang'], shut['3-trua'], shut['3-chieu'], shut['3-toi']]).toEqual(Array(4).fill('Nghỉ thứ Hai'));
  });

  it('says when it opens later, and nothing without opening hours', () => {
    const late = place('l', { open: [{ from: '09:00', to: '22:00' }] });
    expect(slotOptions(emptyPlan(2), late, [late], () => 20)[0].shut).toBe('Mở 9:00');
    expect(slotOptions(emptyPlan(2), place('u'), [place('u')], () => 20).every((o) => o.shut === undefined)).toBe(true);
  });

  it('keeps a cell good when the wait at the door is an hour or less', () => {
    const at = (from: string) => {
      const p = place('w', { open: [{ from, to: '22:00' }] });
      return slotOptions(emptyPlan(2), p, [p], () => 20)[0];
    };
    const soon = at('08:30');
    expect([soon.shut, soon.opens]).toEqual([undefined, 'Mở 8:30']);
    expect(suggestSlot([soon, { ...soon, key: '1-chieu', opens: undefined }], 'sang', 60)).toBe('1-sang');
    expect(at('10:30')).toMatchObject({ shut: 'Mở 10:30' });
    expect(at('10:30').opens).toBeUndefined();
  });

  it('without a travel date does not call a day off what is only closed for the night', () => {
    expect(slotOptions(emptyPlan(2), museum, [museum], () => 20).find((o) => o.key === '1-toi')!.shut).toBe('Đóng 17:00');
  });

  it('is never the preselected cell while an open one is left', () => {
    const cell = (key: string, over: Partial<SlotOption> = {}) => ({ key, freeMin: 200, count: 0, fits: true, clean: true, addedMin: 0, current: false, ...over }) as SlotOption;
    expect(suggestSlot([cell('3-sang', { shut: 'Nghỉ thứ Hai' }), cell('1-chieu')], 'sang', 60)).toBe('1-chieu');
    // Ô mở mà chật vẫn hơn ô rộng mà đóng cửa.
    expect(suggestSlot([cell('1-toi', { shut: 'Đóng 17:00' }), cell('2-chieu', { fits: false, clean: false, freeMin: 0 })], 'toi', 60)).toBe('2-chieu');
    expect(suggestSlot([cell('3-sang', { shut: 'Nghỉ thứ Hai' })], 'sang', 60)).toBe('3-sang');
  });
});

describe('suggestSlot and noon', () => {
  const option = (key: string, fits = true) => ({ key, freeMin: fits ? 200 : 0, count: 0, fits, clean: fits, addedMin: 0, current: false }) as SlotOption;
  const options = [option('1-sang', false), option('1-trua'), option('1-chieu', false)];
  it('keeps noon for meals unless nothing else fits', () => {
    expect(suggestSlot([option('1-trua'), option('1-chieu')], 'bat-ky', 60)).toBe('1-chieu');
    expect(suggestSlot(options, 'sang', 60)).toBe('1-trua');
    expect(suggestSlot([option('1-sang'), option('1-trua')], 'trua', 60)).toBe('1-trua');
  });
});

describe('the preselected cell', () => {
  it('goes to the day that is already near, counting the drive to and from its neighbours', () => {
    const far = place('far');
    const near = place('near', { durationMin: 60 });
    // near sát với x (ngày 2), cách far một tiếng rưỡi.
    const x = place('x', { durationMin: 60 });
    const road = (a: string, b: string) => ([a, b].every((id) => id === 'near' || id === 'x') ? 5 : [a, b].includes('far') && [a, b].includes('near') ? 90 : 40);
    const plan = addToSlot(addToSlot(emptyPlan(2), 'far', '1-sang'), 'x', '2-sang');
    const options = slotOptions(plan, near, [far, near, x], road);
    expect(options.find((o) => o.key === '2-sang')).toMatchObject({ fits: true, addedMin: 5 });
    expect(suggestSlot(options, 'chieu', 100)).toBe('2-chieu');
    expect(suggestSlot(options, 'bat-ky', 100)).toBe('2-sang');
  });
});

describe('the preselected cell on the suggested plans', () => {
  /** Tổng phút quá giờ: đúng số mà cảnh báo "Quá … phút" của lịch nói ra. */
  const overMin = (plan: Plan) => {
    const places = VISIBLE_PLACES.filter((p) => placeAt(plan, p.id) !== null);
    return ([1, 2, 3] as const).reduce((sum, d) => sum + [...dayHealth(plan, d, { places, drive: driveMinutes }).over.values()].reduce((a, b) => a + b, 0), 0);
  };

  it.each(Object.values(DEFAULT_PLANS).map((p) => [p.days, p] as const))('never runs a slot over while another open cell does not: %s days', (_days, plan) => {
    const bad: string[] = [];
    const before = overMin(plan);
    for (const p of VISIBLE_PLACES) {
      if (placeAt(plan, p.id)) continue;
      const options = slotOptions(plan, p, VISIBLE_PLACES, driveMinutes);
      const chosen = suggestSlot(options, p.bestSlot, p.durationMin, isSunsetSpot(p));
      if (overMin(addBeforeSunset(plan, p.id, chosen, VISIBLE_PLACES)) <= before) continue;
      // Ô không quá giờ mà tới nơi đã đóng cửa thì không phải ô tốt hơn.
      const calm = activeSlotKeys(plan.days).filter((k) => !options.find((o) => o.key === k)!.shut && overMin(addBeforeSunset(plan, p.id, k, VISIBLE_PLACES)) <= before);
      if (calm.length) bad.push(`${p.id} ${chosen} thay vì ${calm}`);
    }
    expect(bad).toEqual([]);
  }, 20_000);
});

describe('the preselected cell for a sunset place', () => {
  const pick = (plan: Plan, id: string) => {
    const p = VISIBLE_PLACES.find((x) => x.id === id)!;
    const options = slotOptions(plan, p, VISIBLE_PLACES, driveMinutes);
    return { options, chosen: suggestSlot(options, p.bestSlot, p.durationMin, isSunsetSpot(p)) };
  };

  it('is an afternoon with room, never the evening, on every suggested plan', () => {
    for (const plan of Object.values(DEFAULT_PLANS))
      for (const p of VISIBLE_PLACES.filter((x) => isSunsetSpot(x) && !placeAt(plan, x.id))) {
        const { options, chosen } = pick({ ...plan, startDate: '2027-01-16' }, p.id);
        const room = options.filter((o) => o.key.endsWith('-chieu') && o.fits && !o.shut);
        if (room.length) expect(room.map((o) => o.key), `${plan.days} ${p.id}`).toContain(chosen);
      }
  });

  it('puts Sêrêpốk Essence in an afternoon of each suggested plan', () => {
    for (const plan of Object.values(DEFAULT_PLANS)) expect(pick(plan, 'serepok-essence').chosen, `${plan.days}`).toMatch(/-chieu$/);
  });

  it('is another day when the only afternoon with room already ends with a sunset', () => {
    const base = { ...emptyPlan(2), startDate: '2027-01-16', slots: { ...emptyPlan(2).slots, '1-chieu': ['dohoho-cafe'], '2-chieu': ['dray-nur'] } };
    expect(pick(base, 'serepok-essence').chosen).toBe('2-chieu');
    expect(pick(base, 'pine-soul-coffee').chosen).toBe('2-chieu');
  });
});
