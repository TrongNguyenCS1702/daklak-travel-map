import { describe, expect, it } from 'vitest';
import type { Place } from '../data/types';
import { PLACES } from '../data/places';
import { dayWarnings, sunsetOf, type DayWarning, type PlanContext } from './daySummary';
import { DEFAULT_PLANS } from './defaultPlans';
import { driveMinutes } from './driveTime';
import { openDuring } from './openHours';
import { activeSlotKeys, addCustom, placeAt, removeFromPlan, type DayNumber, type Plan } from './itinerary';
import { slotLoad } from './timeline';
import { driveOf, mk, planOf, randomPlan, seeded } from './planFixtures';
import { ideasForSlot, insertIdea, mealsNear, scoreIdea, type ScoreInput } from './suggest';

const ctx = (places: Place[], table: Record<string, number> = {}, liked?: string[]): PlanContext => ({
  places,
  drive: driveOf(table),
  liked: liked && new Set(liked),
});
const ids = (list: { placeId: string }[]) => list.map((x) => x.placeId);
const empty = planOf({});

describe('scoreIdea', () => {
  const base: ScoreInput = {
    place: mk('p'),
    slot: 'chieu',
    slotStartMin: 810,
    liked: false,
    hasRestaurant: false,
    addedDriveMin: 0,
    neighbours: [],
    startMin: 820,
    leaveMin: 880,
    sunsetMin: 1061,
    knownOpen: false,
  };
  const score = (patch: Partial<ScoreInput>) => scoreIdea({ ...base, ...patch });
  const eat = mk('e', { category: 'an-uong' });

  it('adds each rule on its own', () => {
    expect(score({})).toBe(-5);
    expect(score({ liked: true })).toBe(95);
    expect(score({ place: mk('p', { bestSlot: 'chieu' }) })).toBe(10);
    expect(score({ place: mk('p', { bestSlot: 'sang' }) })).toBe(-20);
    expect(score({ place: mk('p', { tier: 'goi-y' }) })).toBe(15);
    expect(score({ addedDriveMin: 25 })).toBe(-30);
    expect(score({ neighbours: ['thien-nhien'] })).toBe(-20);
    expect(score({ knownOpen: true })).toBe(15);
    expect(score({}) - score({ place: mk('p', { singleSource: true }) })).toBe(8); // giờ không rõ (20) nặng hơn hẳn một nguồn
    expect(score({ place: mk('p', { singleSource: true }) })).toBe(-13);
    expect(score({ place: mk('p', { meals: ['chieu'] }) })).toBe(15);
    expect(score({ place: mk('p', { goodFor: ['hoang-hon'] }), startMin: 1000, leaveMin: 1060 })).toBe(20);
    expect(score({ place: mk('p', { goodFor: ['hoang-hon'] }) })).toBe(-5);
  });

  it('puts restaurants on top of a meal slot without one, and pushes a second one down', () => {
    expect(score({ place: eat, slot: 'trua' })).toBe(995);
    expect(score({ place: eat, slot: 'toi' })).toBe(995);
    expect(score({ place: eat, slot: 'chieu' })).toBe(-5);
    expect(score({ place: eat, slot: 'toi', hasRestaurant: true })).toBe(-305);
    const breakfast = mk('e', { category: 'an-uong', meals: ['sang'] });
    expect(score({ place: breakfast, slot: 'sang', slotStartMin: 450 })).toBe(1015);
    expect(score({ place: breakfast, slot: 'sang', slotStartMin: 540 })).toBe(-5);
    expect(score({ place: breakfast, slot: 'chieu' })).toBe(-65);
  });
});

describe('ideasForSlot', () => {
  it('leaves out everything the traveller should not be sent to', () => {
    const places = [
      mk('ok'),
      mk('used'),
      mk('parked'),
      mk('hidden', { hidden: true }),
      mk('unverified', { unverified: true }),
      mk('vague', { coordPrecision: 'xa' }),
      mk('bed', { category: 'luu-tru' }),
      mk('later', { tier: 'lan-sau' }),
      mk('shut', { open: [{ from: '18:00', to: '22:00' }] }),
      mk('tour', { startsAt: '08:00' }),
      mk('long', { durationMin: 265 }),
    ];
    const plan = planOf({ '2-sang': ['used'] }, 2, { unscheduled: ['parked'] });
    expect(ids(ideasForSlot(plan, '1-chieu', ctx(places), { limit: 20 }))).toEqual(['ok']);
    expect(ideasForSlot(plan, '3-chieu', ctx(places))).toEqual([]);
  });

  it('takes a fixed tour only when you can arrive in time', () => {
    const tour = mk('tour', { startsAt: '08:00' });
    expect(ids(ideasForSlot(empty, '1-sang', ctx([tour])))).toEqual(['tour']);
    expect(ideasForSlot(empty, '1-sang', ctx([tour], { 'bmt tour': 40 }))).toEqual([]);
  });

  it('never pushes a planned tour past its start', () => {
    const places = [mk('tour', { startsAt: '08:00' }), mk('p')];
    const plan = planOf({ '1-sang': ['tour'] });
    const [idea] = ideasForSlot(plan, '1-sang', ctx(places));
    expect(idea).toMatchObject({ index: 1 });
  });

  it('inserts where it adds the least driving and reports the numbers', () => {
    const places = [mk('a'), mk('b'), mk('n', { durationMin: 30 })];
    const table = { 'bmt a': 10, 'a b': 40, 'b bmt': 10, 'a n': 20, 'n b': 22, 'bmt n': 50 };
    const plan = planOf({ '1-sang': ['a', 'b'] });
    const [idea] = ideasForSlot(plan, '1-sang', ctx(places, table));
    // Trước: 10+40+10 = 60. Chèn giữa: 10+20+22+10 = 62. 7:30 + 10 + 60 + 20 = 9:00.
    expect(idea).toEqual({
      placeId: 'n', slot: '1-sang', index: 1, addedDriveMin: 2,
      startMin: 540, leaveMin: 570, freeAfterMin: 240 - (60 + 60 + 30 + 62), liked: false,
    });
    expect(insertIdea(plan, idea).slots['1-sang']).toEqual(['a', 'n', 'b']);
  });

  it('counts the leg into the next slot and the way home', () => {
    const places = [mk('a'), mk('z'), mk('n')];
    const table = { 'bmt a': 10, 'a z': 60, 'z bmt': 10, 'a n': 5, 'n z': 5 };
    const [idea] = ideasForSlot(planOf({ '1-sang': ['a'], '1-toi': ['z'] }), '1-chieu', ctx(places, table));
    expect(idea.addedDriveMin).toBe(-50);
  });

  it('ranks liked, then score, then id, and stops at the limit', () => {
    const places = [mk('d'), mk('c'), mk('b'), mk('a'), mk('y', { tier: 'goi-y' })];
    expect(ids(ideasForSlot(empty, '1-chieu', ctx(places)))).toEqual(['y', 'a', 'b']);
    expect(ids(ideasForSlot(empty, '1-chieu', ctx(places, {}, ['d'])))).toEqual(['d', 'y', 'a']);
    expect(ids(ideasForSlot(empty, '1-chieu', ctx(places), { limit: 1 }))).toEqual(['y']);
  });

  it('offers only places to eat at noon, restaurants first', () => {
    const places = [
      mk('view', { tier: 'goi-y' }),
      mk('cafe', { category: 'ca-phe' }),
      mk('lunchcafe', { category: 'ca-phe', meals: ['trua'], dishes: ['Cơm lam'] }),
      mk('com', { category: 'an-uong' }),
      mk('pho', { category: 'an-uong', meals: ['sang'] }),
    ];
    expect(ids(ideasForSlot(empty, '1-trua', ctx(places, {}, ['lunchcafe'])))).toEqual(['com', 'lunchcafe']);
  });

  it('replaces a stop with the same kind, as if it were already gone', () => {
    const places = [
      mk('old', { category: 'ca-phe', durationMin: 200 }),
      mk('new', { category: 'ca-phe', durationMin: 200 }),
      mk('other'),
    ];
    const plan = planOf({ '1-chieu': ['old'] });
    expect(ideasForSlot(plan, '1-chieu', ctx(places))).toEqual([]);
    const swaps = ideasForSlot(plan, '1-chieu', ctx(places), { sameAs: 'old' });
    expect(ids(swaps)).toEqual(['new']);
    expect(insertIdea(removeFromPlan(plan, 'old'), swaps[0]).slots['1-chieu']).toEqual(['new']);
  });

  it('does not mutate its input, and insertIdea ignores a stale idea', () => {
    const places = [mk('a')];
    const plan = planOf({});
    const snapshot = JSON.stringify(plan);
    const [idea] = ideasForSlot(plan, '1-chieu', ctx(places));
    const once = insertIdea(plan, idea);
    expect(JSON.stringify(plan)).toBe(snapshot);
    expect(insertIdea(once, idea)).toBe(once);
    expect(insertIdea(plan, { ...idea, slot: '3-chieu' })).toBe(plan);
  });
});

describe('mealsNear', () => {
  const eat = (id: string, patch: Partial<Place> = {}) => mk(id, { category: 'an-uong', ...patch });
  const places = [
    mk('falls'),
    eat('near'),
    eat('far'),
    eat('shut', { open: [{ from: '17:00', to: '21:00' }] }),
    eat('soup', { meals: ['sang'] }),
    eat('vague', { coordPrecision: 'xa' }),
    mk('cafe', { category: 'ca-phe' }),
  ];
  const table = { 'falls near': 5, 'falls far': 30, 'bmt near': 40, 'bmt far': 2 };

  it('sorts open places by driving from the stop before', () => {
    const plan = planOf({ '1-sang': ['falls'] });
    // Không ghi giờ mở thì đánh dấu là chưa rõ.
    expect(mealsNear(plan, '1-trua', ctx(places, table))).toEqual([
      { placeId: 'near', driveMin: 5, unsure: true },
      { placeId: 'far', driveMin: 30, unsure: true },
    ]);
    expect(ids(mealsNear(planOf({}), '1-trua', ctx(places, table)))).toEqual(['far', 'near']);
    expect(mealsNear(plan, '1-trua', ctx(places, table), 1)).toHaveLength(1);
  });
});

const signature = (w: DayWarning) => `${w.kind} ${'placeId' in w ? w.placeId : 'slot' in w ? w.slot : ''}`;
const serious = (plan: Plan, c: PlanContext, day: DayNumber) =>
  dayWarnings(plan, day, c)
    .filter((w) => w.kind === 'dong-cua' || (w.kind === 'qua-gio' && !w.minor))
    .map(signature);

describe('places that need a boat booked', () => {
  const board = { lngLat: [108.18, 12.42] as [number, number], label: 'bến thuyền' };
  const places = [mk('boat', { category: 'an-uong', meals: ['trua'], board }), mk('land', { category: 'an-uong', meals: ['trua'] })];
  const c = ctx(places, {});

  it('are not offered to fill a gap or as food nearby unless hearted', () => {
    const plan = planOf({});
    const liked = { ...c, liked: new Set(['boat']) };
    for (const [context, want] of [[c, ['land']], [liked, ['boat', 'land']]] as const) {
      expect(ideasForSlot(plan, '1-trua', context).map((i) => i.placeId).sort()).toEqual(want);
      expect(mealsNear(plan, '1-trua', context).map((m) => m.placeId).sort()).toEqual(want);
    }
  });
});

describe('suggestions over many plans', () => {
  const rand = seeded(7);
  const hours = [
    undefined,
    [{ from: '07:00', to: '11:00' }],
    [{ from: '13:00', to: '17:00' }],
    [{ days: [2, 3, 4, 5, 6, 0], from: '08:00', to: '21:00' }],
  ];
  const fake = Array.from({ length: 24 }, (_, i) =>
    mk(`p${i}`, {
      category: (['thien-nhien', 'an-uong', 'ca-phe', 'buon-lang'] as const)[i % 4],
      durationMin: 30 + Math.floor(rand() * 90),
      ...(i % 7 === 0 && { startsAt: '08:30' }),
      open: hours[i % hours.length],
    }),
  );
  const table: Record<string, number> = {};
  const all = ['bmt', ...fake.map((p) => p.id)];
  for (const a of all) for (const b of all) if (a < b) table[`${a} ${b}`] = 5 + Math.floor(rand() * 50);

  it('never creates a closed stop or a real overrun', () => {
    let checked = 0;
    for (let n = 0; n < 30; n++) {
      const c = ctx(fake, table);
      const plan = randomPlan(rand, fake.map((p) => p.id), 2.5, 2, n % 2 ? '2027-01-18' : undefined);
      for (const slot of activeSlotKeys(plan.days)) {
        const day = Number(slot[0]) as DayNumber;
        for (const idea of ideasForSlot(plan, slot, c)) {
          const next = insertIdea(plan, idea);
          const before = serious(plan, c, day);
          expect(serious(next, c, day).filter((w) => !before.includes(w))).toEqual([]);
          expect(slotLoad(next, slot, fake, c.drive).overloaded).toBe(false);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
  }, 20_000);
});

describe('on the real data', () => {
  const c: PlanContext = { places: PLACES, drive: driveMinutes };

  it('fills the emptied afternoon of day 2 with safe, explained ideas', () => {
    const plan = { ...DEFAULT_PLANS[2.5], slots: { ...DEFAULT_PLANS[2.5].slots, '2-chieu': [] } };
    const ideas = ideasForSlot(plan, '2-chieu', c);
    expect(ideas).toHaveLength(3);
    for (const idea of ideas) {
      const p = PLACES.find((x) => x.id === idea.placeId)!;
      expect(p.hidden || p.unverified || p.coordPrecision === 'xa').toBeFalsy();
      expect(p.category).not.toBe('luu-tru');
      expect(p.tier).not.toBe('lan-sau');
      expect(placeAt(plan, p.id)).toBeNull();
      expect(idea.freeAfterMin).toBeGreaterThanOrEqual(0);
      expect(idea.leaveMin - idea.startMin).toBe(p.durationMin);
    }
    console.log(ideas);
  });

  // Đo số lần tra giờ lái chứ không đo giờ đồng hồ: giờ đồng hồ trượt ngưỡng mỗi khi máy bận. Đo ngày viết
  // test: 6.490 lần (lịch đầy) và 2.761 lần (lịch thưa). Bỏ điểm trần, thử mọi chỗ vào lịch, thì gấp nhiều lần.
  it('does little work to answer every slot of a three day plan, with 80 places', () => {
    const many = Array.from({ length: 80 }, (_, i) => ({ ...PLACES[i % PLACES.length], id: `${PLACES[i % PLACES.length].id}-${i}` }));
    const rand = seeded(3);
    let lookups = 0;
    const drive = (a: string, b: string) => {
      lookups++;
      return a === b ? 0 : 5 + ((a.length * 7 + b.length * 13) % 25);
    };
    const full = randomPlan(rand, many.map((p) => p.id), 3, 3);
    const sparse = randomPlan(rand, many.map((p) => p.id), 3, 1);
    for (const plan of [full, sparse]) {
      lookups = 0;
      for (const slot of activeSlotKeys(3)) ideasForSlot(plan, slot, { places: many, drive });
      expect(lookups).toBeLessThan(8_000);
    }
  }, 20_000);
});

describe('after dark', () => {
  const lake = mk('lake');
  const village = mk('village', { category: 'buon-lang' });
  const night = mk('night', { bestSlot: 'toi' });
  const lit = mk('lit', { open: [{ from: '07:00', to: '23:00' }] });
  const bar = mk('bar', { category: 'ca-phe' });

  it('keeps nature and villages out of the dark unless they belong to the evening or are known open', () => {
    const c = ctx([lake, village, night, lit, bar]);
    expect(ids(ideasForSlot(planOf({}), '1-toi', c, { limit: 20 })).sort()).toEqual(['bar', 'lit', 'night']);
    expect(ids(ideasForSlot(planOf({}), '1-chieu', c, { limit: 20 }))).toContain('lake');
    const plan = planOf({ '1-toi': ['night'] });
    expect(ids(ideasForSlot(plan, '1-toi', ctx([night, lake]), { sameAs: 'night' }))).toEqual([]);
  });

  it('never sends you to an unlit place after sunset on the real data', () => {
    const c: PlanContext = { places: PLACES, drive: driveMinutes };
    let checked = 0;
    for (const startDate of [undefined, '2027-01-16']) {
      const base = DEFAULT_PLANS[2];
      const plan = { ...base, ...(startDate && { startDate }), slots: { ...base.slots, '1-toi': [], '2-toi': [] } };
      for (const slot of ['1-toi', '2-toi'] as const) {
        for (const idea of ideasForSlot(plan, slot, c, { limit: 50 })) {
          const p = PLACES.find((x) => x.id === idea.placeId)!;
          checked++;
          if (p.category !== 'thien-nhien' && p.category !== 'buon-lang') continue;
          const day = Number(slot[0]) as DayNumber;
          const weekday = startDate ? new Date(2027, 0, 15 + day).getDay() : null;
          const lit = p.bestSlot === 'toi' || openDuring(p, weekday, idea.startMin, idea.leaveMin) === true;
          expect(lit || idea.leaveMin <= sunsetOf(plan, day, p.lngLat) + 15, p.id).toBe(true);
        }
      }
    }
    expect(checked).toBeGreaterThan(5);
  });
});

describe('meals and driving limits', () => {
  const eat = (id: string, patch: Partial<Place> = {}) => mk(id, { category: 'an-uong', ...patch });

  it('counts a lunch cafe as the meal of the slot', () => {
    const places = [mk('cafe', { category: 'ca-phe', meals: ['toi'], dishes: ['Gà nướng'] }), eat('com'), mk('bar', { category: 'ca-phe' })];
    expect(ids(ideasForSlot(planOf({ '1-toi': ['cafe'] }), '1-toi', ctx(places)))[0]).toBe('bar');
  });

  it('suggests a restaurant only within 45 extra minutes, unless liked', () => {
    const places = [eat('far'), eat('edge')];
    const table = { 'bmt far': 23, 'bmt edge': 22 };
    expect(ids(ideasForSlot(planOf({}), '1-toi', ctx(places, table)))).toEqual(['edge']);
    expect(ids(ideasForSlot(planOf({}), '1-toi', ctx(places, table, ['far'])))).toContain('far');
  });

  it('adds no driving to a day already at 240 minutes', () => {
    const places = [mk('a'), mk('on'), mk('off')];
    const table = { 'bmt a': 120, 'a on': 0, 'bmt on': 120, 'a off': 5, 'bmt off': 120 };
    expect(ids(ideasForSlot(planOf({ '1-sang': ['a'] }), '1-chieu', ctx(places, table)))).toEqual(['on']);
  });

  it('counts the custom items standing after the last stop', () => {
    const places = [mk('falls'), eat('near', { open: [{ from: '10:00', to: '13:00' }] })];
    const plan = planOf({ '1-sang': ['falls'] });
    const table = { 'falls near': 5 };
    expect(ids(mealsNear(plan, '1-trua', ctx(places, table)))).toEqual(['near']);
    // nghỉ 4 tiếng sau thác: tới quán 12:45 là không kịp ngồi trọn
    expect(mealsNear(addCustom(plan, '1-sang', { title: 'Nghỉ', durationMin: 240 }), '1-trua', ctx(places, table))).toEqual([]);
  });
});

describe('lunch where the traveller is', () => {
  const c: PlanContext = { places: PLACES, drive: driveMinutes };
  const first = (slots: Plan['slots'], slot: '1-trua' | '2-trua') =>
    ids(ideasForSlot({ ...planOf({}), startDate: '2027-01-16', slots: { ...planOf({}).slots, ...slots } }, slot, c));

  it('offers lake places after a morning at Lak lake, before town places on the way home', () => {
    const found = first({ '2-sang': ['ho-lak', 'buon-jun'] }, '2-trua');
    for (const id of found) expect(PLACES.find((p) => p.id === id)!.cluster).toBe('ho-lak');
  });
  it('offers Buon Don places after a morning in Yok Don', () => {
    const found = first({ '1-sang': ['yok-don-voi'] }, '1-trua');
    expect(found.slice(0, 2).sort()).toEqual(['nha-hang-san-si', 'quan-son-phuong']);
  });
});

describe('right after lunch', () => {
  const places = [
    mk('lunch', { category: 'an-uong', meals: ['trua'] }),
    mk('noodles', { category: 'an-uong' }),
    mk('coffee', { category: 'ca-phe' }),
  ];

  it('the afternoon offers coffee, not another full meal', () => {
    expect(ids(ideasForSlot(planOf({ '1-trua': ['lunch'] }), '1-chieu', ctx(places)))).toEqual(['coffee']);
    expect(ids(ideasForSlot(empty, '1-chieu', ctx(places)))).toContain('noodles');
    // Đổi một quán đã xếp thì vẫn gợi ý quán khác.
    expect(ids(ideasForSlot(planOf({ '1-trua': ['lunch'], '1-chieu': ['noodles'] }), '1-chieu', ctx([...places, mk('pho', { category: 'an-uong' })]), { sameAs: 'noodles' }))).toContain('pho');
  });
});
