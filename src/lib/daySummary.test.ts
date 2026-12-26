import { describe, expect, it } from 'vitest';
import { addCustom, addToSlot, movePlace } from './itinerary';
import { daySummary, dayWarnings, type PlanContext } from './daySummary';
import { driveOf, mk, planOf } from './planFixtures';

const ctx = (places: PlanContext['places'], table: Record<string, number> = {}, liked?: string[]): PlanContext => ({
  places,
  drive: driveOf(table),
  liked: liked && new Set(liked),
});
const daily = (from: string, to: string) => [{ from, to }];

describe('daySummary', () => {
  const places = [
    mk('a', { priceFrom: 30_000, priceTo: 50_000 }),
    mk('b', { durationMin: 45, goodFor: ['mien-phi'] }),
    mk('c', { durationMin: 30 }),
    mk('d', { priceFrom: 100_000 }),
    mk('h', { category: 'luu-tru', priceFrom: 900_000 }),
  ];

  it('adds driving, time at places, price per person and the hour back in town', () => {
    let plan = planOf({ '1-sang': ['a', 'b'], '1-chieu': ['c', 'd'], '1-toi': ['h'] });
    plan = addCustom(plan, '1-trua', { title: 'Nghỉ', durationMin: 30 });
    // 5 chặng 10 phút: bmt-a-b-c-d-h, ngủ ở h nên hết ngày ở đó. Tối: tới h lúc 18:00, + 60 = 19:00.
    expect(daySummary(plan, 1, ctx(places))).toEqual({
      driveMin: 50,
      playMin: 60 + 45 + 30 + 60, // chỗ ngủ không tính là chơi
      cost: { from: 130_000, to: 150_000, missing: ['c'] },
      endMin: 1140,
    });
  });

  it('has no cost when nothing is priced, and nothing at all on an empty day', () => {
    expect(daySummary(planOf({ '1-sang': ['c'] }), 1, ctx(places)).cost).toBeNull();
    expect(daySummary(planOf({ '1-sang': ['b'] }), 1, ctx(places)).cost).toEqual({ from: 0, to: 0, missing: [] });
    expect(daySummary(planOf({}), 1, ctx(places))).toEqual({ driveMin: 0, playMin: 0, cost: null, endMin: null });
  });
});

describe('dong-cua', () => {
  // 2027-01-18 là thứ Hai.
  const museum = mk('m', { open: [{ days: [2, 3, 4, 5, 6, 0], from: '08:00', to: '17:00' }] });
  const late = mk('n', { open: daily('14:00', '22:00') });

  it('says when it opens if you come too early, and moves to a slot where the whole stay fits', () => {
    const plan = planOf({ '1-sang': ['n'] });
    expect(dayWarnings(plan, 1, ctx([late]))).toEqual([
      { kind: 'dong-cua', placeId: 'n', slot: '1-sang', opensAt: 840, closedAllDay: false, fix: '1-toi' },
    ]);
  });

  it('closed on the weekday: offers the next day', () => {
    const plan = planOf({ '1-sang': ['m'] }, 2, { startDate: '2027-01-18' });
    expect(dayWarnings(plan, 1, ctx([museum]))).toEqual([
      { kind: 'dong-cua', placeId: 'm', slot: '1-sang', closedAllDay: true, fix: '2-chieu' }, // 2-sang tới 7:40 chưa mở, buổi trưa để ăn
    ]);
    const fixed = movePlace(plan, 'm', '2-chieu', Infinity);
    expect(dayWarnings(fixed, 2, ctx([museum]))).toEqual([]);
  });

  it('without a date only concludes what holds every weekday', () => {
    // Đi sau 8:00 thì ngày thường nào cũng mở, chỉ thứ Hai nghỉ: chưa có ngày đi nên không kết luận.
    expect(dayWarnings(planOf({ '1-sang': ['m'] }, 2, { dayStart: { 1: 500 } }), 1, ctx([museum]))).toEqual([]);
    expect(dayWarnings(planOf({ '1-sang': ['m'] }, 2, { startDate: '2027-01-19', dayStart: { 1: 500 } }), 1, ctx([museum]))).toEqual([]);
  });

  it('also warns when it shuts before you leave', () => {
    const early = mk('e', { durationMin: 120, open: daily('07:00', '09:00') });
    // tới 7:40, rời 9:40
    expect(dayWarnings(planOf({ '1-sang': ['e'] }), 1, ctx([early]))).toEqual([
      { kind: 'dong-cua', placeId: 'e', slot: '1-sang', closesAt: 540, closedAllDay: false },
    ]);
  });

  it('never offers a fix that overloads a slot, and stays quiet when hours are unknown', () => {
    const big = mk('big', { durationMin: 200 });
    const plan = planOf({ '1-sang': ['n'], '1-chieu': ['big'], '2-chieu': ['big'] });
    expect(dayWarnings(plan, 1, ctx([late, big]))[0]).toMatchObject({ fix: '1-toi' });
    expect(dayWarnings(planOf({ '1-sang': ['big'] }), 1, ctx([big]))).toEqual([]);
  });
});

describe('qua-gio', () => {
  const places = [
    mk('x', { durationMin: 120, tier: 'goi-y' }),
    mk('y', { durationMin: 100 }),
    mk('z', { durationMin: 60 }),
    mk('eat', { durationMin: 40, category: 'an-uong' }),
    mk('s', { durationMin: 230 }),
  ];
  const only = (plan: ReturnType<typeof planOf>, liked?: string[]) => dayWarnings(plan, 1, ctx(places, {}, liked));

  it('marks an overrun under 15 minutes as minor', () => {
    // 10 + 230 + 10 = 250 trên 240
    expect(only(planOf({ '1-sang': ['s'] }))).toEqual([
      { kind: 'qua-gio', slot: '1-sang', overMin: 10, minor: true, dropId: 's' },
    ]);
  });

  it('suggests dropping the one stop that clears it with the least loss', () => {
    // 4 chặng 10 + 120 + 100 + 60 = 320, quá 80: bỏ z (70) không đủ, bỏ y (110) đủ, bỏ x (130) đủ.
    expect(only(planOf({ '1-sang': ['x', 'y', 'z'] }))).toEqual([
      { kind: 'qua-gio', slot: '1-sang', overMin: 80, minor: false, dropId: 'y' },
    ]);
    expect(only(planOf({ '1-sang': ['x', 'y', 'z'] }), ['y'])[0]).toMatchObject({ dropId: 'x' });
    expect(only(planOf({ '1-sang': ['x', 'y', 'z'] }), ['y', 'x'])[0]).not.toHaveProperty('dropId');
  });

  it('never drops the only restaurant of the slot', () => {
    // 3 chặng 10 + 230 + 40 = 300, quá 60: chỉ bỏ s mới đủ.
    expect(only(planOf({ '1-sang': ['eat', 's'] }))[0]).toMatchObject({ dropId: 's' });
    // Tới quán 11:00: 40 + 10 + 100 + 10 về = 13:40, quá 13:30 10 phút: bỏ y
    expect(only(planOf({ '1-trua': ['eat', 'y'] }))[0]).toMatchObject({ overMin: 10, dropId: 'y' });
    expect(only(planOf({ '1-trua': ['eat', 'y'] }), ['y'])[0]).not.toHaveProperty('dropId');
  });
});

describe('lai-nhieu and mat-hoang-hon', () => {
  const sunset = mk('v', { goodFor: ['hoang-hon'], bestSlot: 'chieu' });

  it('warns from 240 minutes of driving a day', () => {
    const places = [mk('f')];
    expect(dayWarnings(planOf({ '1-sang': ['f'] }), 1, ctx(places, { 'bmt f': 120 }))).toContainEqual({
      kind: 'lai-nhieu',
      driveMin: 240,
    });
    expect(dayWarnings(planOf({ '1-sang': ['f'] }), 1, ctx(places, { 'bmt f': 119 })).map((w) => w.kind)).toEqual(['qua-gio']);
  });

  it('warns when you reach a sunset spot after sunset, using 15 January without a date', () => {
    const warnings = dayWarnings(planOf({ '1-chieu': ['x'], '1-toi': ['v'] }), 1, ctx([mk('x', { durationMin: 255 }), sunset]));
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatchObject({ kind: 'mat-hoang-hon', placeId: 'v', slot: '1-toi', startMin: 1080 });
    const set = (warnings[0] as { sunsetMin: number }).sunsetMin;
    expect(Math.abs(set - (17 * 60 + 41))).toBeLessThanOrEqual(2);
    expect(dayWarnings(planOf({ '1-chieu': ['v'] }), 1, ctx([sunset]))).toEqual([]);
    const morningSpot = mk('v', { goodFor: ['hoang-hon'], bestSlot: 'sang' });
    expect(dayWarnings(planOf({ '1-toi': ['v'] }), 1, ctx([morningSpot]))).toEqual([]);
  });
});

describe('dong-cua times', () => {
  const shop = mk('s', { open: [{ from: '09:00', to: '17:00' }] });
  const museum = mk('s', { open: [{ days: [2, 3, 4, 5], from: '09:00', to: '17:00' }, { days: [6, 0], from: '09:00', to: '16:00' }] });
  const first = (plan: ReturnType<typeof planOf>, place = shop) => dayWarnings(plan, 1, ctx([place]))[0];
  const times = (w: object) =>
    Object.fromEntries(Object.entries(w).filter(([k]) => ['opensAt', 'closesAt', 'closedSince', 'closedAllDay'].includes(k)));

  for (const startDate of [undefined, '2027-01-19']) {
    const dated = startDate ? { startDate } : {};
    it(`tells not yet open, closing during the visit and already closed apart (${startDate ?? 'no date'})`, () => {
      // tới 7:40
      expect(times(first(planOf({ '1-sang': ['s'] }, 2, dated)))).toEqual({ opensAt: 540, closedAllDay: false });
      // chiều 16:30 -> 17:30
      const custom = (min: number) =>
        addCustom(planOf({}, 2, dated), '1-chieu', { title: 'Nghỉ', durationMin: min });
      const at = (min: number) => addToSlot(custom(min), 's', '1-chieu');
      expect(times(first(at(170)))).toEqual({ closesAt: 1020, closedAllDay: false });
      expect(times(first(at(240)))).toEqual({ closedSince: 1020, closedAllDay: false });
    });
  }

  it('without a date gives the hour only when the open days agree', () => {
    expect(times(first(planOf({ '1-sang': ['s'] }), museum))).toEqual({ opensAt: 540, closedAllDay: false });
    let plan = addCustom(planOf({}), '1-chieu', { title: 'Nghỉ', durationMin: 240 });
    plan = addToSlot(plan, 's', '1-chieu'); // tới 17:40, đóng 17:00 hoặc 16:00 tuỳ ngày
    expect(times(first(plan, museum))).toEqual({ closedAllDay: false });
  });
});

describe('fix for a meal', () => {
  it('moves a restaurant only to a slot whose meal it serves', () => {
    const pho = mk('pho', { category: 'an-uong', meals: ['sang', 'toi'], open: [{ from: '13:00', to: '22:00' }] });
    expect(dayWarnings(planOf({ '1-sang': ['pho'] }), 1, ctx([pho]))[0]).toMatchObject({ fix: '1-toi' });
  });
  it('does not let a breakfast place stand for the only lunch', () => {
    const places = [
      mk('pho', { category: 'an-uong', meals: ['sang'], durationMin: 40 }),
      mk('y', { durationMin: 100 }),
    ];
    expect(dayWarnings(planOf({ '1-trua': ['pho', 'y'] }), 1, ctx(places, {}, ['y']))[0]).toMatchObject({ dropId: 'pho' });
  });
});

describe('a price with only an upper end', () => {
  it('is missing', () => {
    const places = [mk('a', { priceTo: 50_000 }), mk('b', { priceFrom: 10_000 })];
    expect(daySummary(planOf({ '1-sang': ['a', 'b'] }), 1, ctx(places)).cost).toEqual({ from: 10_000, to: 10_000, missing: ['a'] });
  });
});
