import { describe, expect, it } from 'vitest';
import type { Category, Cluster, Place } from '../data/types';
import { PLACES } from '../data/places';
import { buildPlan, type BuildInput, type Pace, type Taste } from './buildPlan';
import { dayHealth, dayWarnings, daySummary, type PlanContext } from './daySummary';
import { driveMinutes } from './driveTime';
import { applySuggested } from './applySuggested';
import { activeSlotKeys, addCustom, setDays, setNote, type DayLength, type DayNumber, type Plan } from './itinerary';
import { driveOf, mk, planOf } from './planFixtures';
import { isSunsetSpot } from './sunset';
import { slotTimeline } from './timeline';
import { tripDays } from './tripDate';

const real: PlanContext = { places: PLACES, drive: driveMinutes };
const TASTES: Taste[] = ['thien-nhien', 'buon-lang', 'an-uong', 'ca-phe'];
const LENGTHS: DayLength[] = [2, 2.5, 3];
const PACES: Pace[] = ['thong-tha', 'vua', 'day'];
const input = (patch: Partial<BuildInput> = {}): BuildInput => ({ days: 2, tastes: [], pace: 'vua', must: [], ...patch });

const placedIn = (plan: Plan, day: number) =>
  activeSlotKeys(plan.days).filter((k) => k.startsWith(`${day}-`)).flatMap((k) => (plan.slots[k] ?? []).map((id) => ({ id, slot: k.split('-')[1] })));
const isTown = (c: Cluster) => c === 'trung-tam' || c === 'ven-bmt';

/** Những điều một người địa phương sẽ soi: không cảnh báo, không ngày trống, quán đúng bữa, mỗi ngày một hướng. */
function check(plan: Plan, ctx: PlanContext, label: string) {
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  for (const day of tripDays(plan)) {
    expect(dayWarnings(plan, day, ctx), `${label} day ${day}`).toEqual([]);
    const items = placedIn(plan, day);
    const daytime = items.filter((x) => x.slot === 'sang' || x.slot === 'chieu');
    expect(daytime.length, `${label} day ${day} has nothing before the evening`).toBeGreaterThan(0);
    const far = new Set<Cluster>();
    for (const { id, slot } of items) {
      const p = byId.get(id)!;
      expect(p.unverified || p.hidden, `${label} ${id}`).toBeFalsy();
      if (p.category === 'an-uong') expect(p.meals ? p.meals.includes(slot as 'trua') : slot !== 'sang', `${label} ${id} at ${slot}`).toBe(true);
      if (slot === 'toi') expect(isTown(p.cluster), `${label} ${id} in the evening`).toBe(true);
      if (!isTown(p.cluster)) far.add(p.cluster);
    }
    if (plan.days === 2.5 && day === 3) expect([...far], `${label} half day`).toEqual([]);
    if (far.size > 1) expect([...far].sort(), `${label} day ${day}`).toEqual(['ho-lak', 'nam-serepok']);
  }
}

describe('buildPlan on the real data', () => {
  it('every length, pace and taste gives a plan without warnings or empty days', () => {
    for (const days of LENGTHS)
      for (const pace of PACES)
        for (const tastes of [...TASTES.map((t) => [t]), TASTES, []])
          for (const startDate of [undefined, '2027-01-18']) {
            const { plan, left } = buildPlan(input({ days, pace, tastes, startDate }), real);
            expect(left).toEqual([]);
            expect(plan.days).toBe(days);
            check(plan, real, `${days}/${pace}/${tastes.join('+')}/${startDate}`);
          }
  }, 30_000);

  it('every visible place asked for alone is placed or explained', () => {
    for (const p of PLACES.filter((x) => !x.hidden)) {
      const { plan, left } = buildPlan(input({ days: 3, must: [p.id] }), real);
      const placed = tripDays(plan).some((d) => placedIn(plan, d).some((x) => x.id === p.id));
      expect(placed !== left.some((l) => l.id === p.id), p.id).toBe(true);
      if (placed) for (const d of tripDays(plan)) expect(dayWarnings(plan, d, real), p.id).toEqual([]);
    }
  }, 30_000);
});

// Thế giới dựng tay: phố 5 phút, mỗi hướng xa cách phố 50, hồ Lắk và thác cách nhau 40.
const spot = (id: string, cluster: Cluster, category: Category = 'buon-lang', patch: Partial<Place> = {}) =>
  mk(id, { cluster, category, tier: 'goi-y', ...patch });
const world: Place[] = [
  ...[1, 2, 3, 4, 5, 6].map((i) => spot(`t${i}`, 'trung-tam')),
  ...[1, 2, 3, 4].map((i) => spot(`ca${i}`, 'trung-tam', 'ca-phe')),
  ...[1, 2, 3, 4].map((i) => spot(`toi${i}`, 'trung-tam', 'an-uong', { meals: ['toi'] })),
  spot('trua1', 'trung-tam', 'an-uong', { meals: ['trua'] }),
  spot('don1', 'tay-bac-buon-don'), spot('don2', 'tay-bac-buon-don'),
  spot('tour', 'tay-bac-buon-don', 'thien-nhien', { durationMin: 180, startsAt: '08:00', bestSlot: 'sang' }),
  spot('don-trua', 'tay-bac-buon-don', 'an-uong', { meals: ['trua'] }),
  spot('lak1', 'ho-lak'), spot('lak2', 'ho-lak'), spot('thac1', 'nam-serepok'), spot('thac2', 'nam-serepok'),
];
const clusterOf = new Map(world.map((p) => [p.id, p.cluster]));
const minutes = (a: string, b: string) => {
  if (a === b) return 0;
  const [x, y] = [a, b].map((id) => clusterOf.get(id) ?? 'trung-tam');
  if (x === y) return x === 'trung-tam' ? 5 : 10;
  if (x === 'trung-tam' || y === 'trung-tam') return 50;
  if ([x, y].sort().join() === 'ho-lak,nam-serepok') return 40;
  return 90;
};
const fake = (extra: Place[] = [], liked: string[] = []): PlanContext => ({ places: [...world, ...extra], drive: minutes, liked: new Set(liked) });
const ids = (plan: Plan) => tripDays(plan).flatMap((d) => placedIn(plan, d).map((x) => x.id));

describe('buildPlan rules', () => {
  it('counts sights by pace, not meals', () => {
    for (const [pace, n] of [['thong-tha', 2], ['vua', 3], ['day', 5]] as const) {
      const ctx = fake();
      const { plan } = buildPlan(input({ pace }), ctx);
      check(plan, ctx, pace);
      for (const d of tripDays(plan)) {
        const sights = placedIn(plan, d).filter((x) => ctx.places.find((p) => p.id === x.id)!.category !== 'an-uong').length;
        expect(sights).toBeLessThanOrEqual(n);
        // Tour 3 tiếng chiếm cả buổi sáng nên ngày có tour không nhét đủ 5 điểm.
        const tour = placedIn(plan, d).some((x) => x.id === 'tour');
        if (pace === 'day') expect(sights).toBeGreaterThanOrEqual(tour ? 3 : 4);
        else expect(sights).toBe(n);
      }
    }
  });

  it('leaves early enough for a tour with a fixed start', () => {
    const { plan } = buildPlan(input({ tastes: ['thien-nhien'] }), fake());
    const day = tripDays(plan).find((d) => placedIn(plan, d).some((x) => x.id === 'tour'))!;
    expect(plan.dayStart?.[day]).toBe(480 - 50);
    expect(slotTimeline(plan, `${day}-sang` as '1-sang', world, minutes)[0]).toMatchObject({ id: 'tour', startMin: 480 });
  });

  it('eats on the way, and leaves noon empty rather than drive far for lunch', () => {
    const noon = (ctx: PlanContext, must = ['don1', 'don2']) => {
      const { plan } = buildPlan(input({ must }), ctx);
      const day = tripDays(plan).find((d) => placedIn(plan, d).some((x) => x.id === 'don1'))!;
      return plan.slots[`${day}-trua` as '1-trua'];
    };
    expect(noon(fake())).toEqual(['don-trua']);
    // Chỉ còn quán trong phố: cả ngày đi Buôn Đôn thì không vòng 100 phút về ăn trưa.
    const far = fake();
    far.places = far.places.filter((p) => p.id !== 'don-trua');
    expect(noon(far, ['tour', 'don1', 'don2'])).toEqual([]);
  });

  it('puts hearted places first', () => {
    const ctx = fake([spot('z-liked', 'trung-tam', 'buon-lang', { tier: 'them' })], ['z-liked']);
    expect(ids(buildPlan(input({ pace: 'thong-tha' }), ctx).plan)).toContain('z-liked');
  });

  it('keeps one café per half day unless coffee is asked for', () => {
    const cafes = (tastes: Taste[]) => {
      const { plan } = buildPlan(input({ pace: 'day', tastes }), fake());
      return tripDays(plan).map((d) => placedIn(plan, d).filter((x) => x.id.startsWith('ca')).length);
    };
    for (const n of cafes([])) expect(n).toBeLessThanOrEqual(2);
    expect(Math.max(...cafes(['ca-phe']))).toBeGreaterThan(2);
  });

  it('treats tastes as a preference: fills the day with other places and says how many matched', () => {
    const nature = [spot('hill', 'trung-tam', 'thien-nhien'), spot('pond', 'trung-tam', 'thien-nhien')];
    const ctx = fake(nature);
    ctx.places = ctx.places.filter((p) => !(isTown(p.cluster) && p.category === 'ca-phe'));
    const r = buildPlan(input({ days: 3, tastes: ['thien-nhien'] }), ctx);
    check(r.plan, ctx, 'pref');
    expect([r.short, r.matched < 9, r.sights]).toEqual([true, true, 9]);
    expect(ids(r.plan)).toEqual(expect.arrayContaining(['hill', 'pond', 'tour']));
  });

  it('keeps the chosen taste in the majority when there is enough of it', () => {
    const r = buildPlan(input({ days: 3, tastes: ['buon-lang'] }), fake());
    expect([r.short, r.matched, r.sights]).toEqual([false, 9, 9]);
  });

  it('prefers a recommended place when filling with another kind', () => {
    const extra = [spot('a-them', 'trung-tam', 'buon-lang', { tier: 'them' }), spot('z-goiy', 'trung-tam', 'buon-lang')];
    const ctx: PlanContext = { places: extra, drive: minutes };
    const { plan } = buildPlan(input({ tastes: ['ca-phe'], pace: 'thong-tha' }), ctx);
    expect(plan.slots['1-sang']).toEqual(['z-goiy']);
  });

  it('has nothing to complain about when no taste was picked', () => {
    const full = buildPlan(input(), fake());
    expect([full.short, full.sights, full.matched]).toEqual([false, 6, 6]);
  });

  it('never leaves a day with nothing before the evening', () => {
    for (const days of [2.5, 3] as const) {
      // Quán cà phê tối không được tính thay cho ban ngày.
      const late = [1, 2, 3].map((i) => spot(`z-toi${i}`, 'trung-tam', 'ca-phe', { bestSlot: 'toi' }));
      const { plan } = buildPlan(input({ days, pace: 'day', tastes: ['ca-phe', 'an-uong'] }), fake(late));
      for (const d of tripDays(plan)) {
        const daytime = placedIn(plan, d).filter((x) => x.slot === 'sang' || x.slot === 'chieu');
        expect(daytime.length, `${days} day ${d}`).toBeGreaterThan(0);
      }
    }
  });

  it('takes the nearer of two directions that are worth the same', () => {
    const ctx = fake();
    ctx.drive = (a, b) => (a !== b && [a, b].includes('bmt') && /^thac/.test(a === 'bmt' ? b : a) ? 35 : minutes(a, b));
    const { plan } = buildPlan(input({ days: 2.5, pace: 'thong-tha' }), ctx);
    expect(ids(plan).some((id) => id.startsWith('thac'))).toBe(true);
    expect(ids(plan).some((id) => id.startsWith('lak'))).toBe(false);
  });

  it('places must-haves, joining the lake and the waterfalls when days are short', () => {
    const { plan, left } = buildPlan(input({ must: ['don1', 'lak1', 'thac1'] }), fake());
    expect(left).toEqual([]);
    expect(ids(plan)).toEqual(expect.arrayContaining(['don1', 'lak1', 'thac1']));
    check(plan, fake(), 'loop');
  });

  it('says a place to sleep outside town cannot be fitted because it is too far to get back from', () => {
    // Lịch nào cũng về Buôn Ma Thuột mỗi tối, nên không giả vờ xếp được chỗ ngủ ở xa.
    const camp = spot('camp', 'ho-lak', 'luu-tru', { durationMin: 180 });
    const inTown = spot('hotel', 'trung-tam', 'luu-tru', { durationMin: 60 });
    const { left, plan } = buildPlan(input({ must: ['camp', 'hotel', 'lak1'] }), fake([camp, inTown]));
    expect(left).toEqual([{ id: 'camp', why: 'qua-xa' }]);
    expect(ids(plan)).toContain('hotel');
  });

  it('counts the café at lunch in the half-day limit', () => {
    const places = [spot('ca-sang', 'trung-tam', 'ca-phe', { bestSlot: 'sang' }), spot('ca-trua', 'trung-tam', 'ca-phe', { meals: ['trua'], dishes: ['Cơm lam'], open: [{ from: '11:00', to: '13:00' }] })];
    const { plan } = buildPlan(input({ pace: 'thong-tha' }), { places, drive: minutes });
    const morning = [...plan.slots['1-sang']!, ...plan.slots['1-trua']!];
    expect(morning).toHaveLength(1);
  });

  it('does not pick a place you have to book a boat for unless it is asked for or hearted', () => {
    const board = { lngLat: [108.18, 12.42] as [number, number], label: 'bến thuyền' };
    const boat = [spot('boat-eat', 'ho-lak', 'an-uong', { meals: ['trua'], board }), spot('boat-see', 'ho-lak', 'buon-lang', { board })];
    const got = (must: string[], liked: string[] = []) => ids(buildPlan(input({ must, pace: 'day' }), fake(boat, liked)).plan).filter((id) => id.startsWith('boat'));
    expect(got(['lak1'])).toEqual([]);
    expect(got(['boat-see'])).toEqual(['boat-see']);
    expect(got(['lak1'], ['boat-see'])).toContain('boat-see');
  });

  describe('a second hotpot', () => {
    // Bảng giờ lái giả chỉ biết cụm của `world`: phải ghi thêm, kẻo quán mới bị coi là ở phố.
    const pot = (id: string, cluster: Cluster, dishes: string[]) => (clusterOf.set(id, cluster), spot(id, cluster, 'an-uong', { meals: ['trua'], dishes }));
    // Hai hướng xa, mỗi hướng chỉ có quán lẩu để ăn trưa.
    const noons = (extra: Place[]) => {
      const ctx = fake(extra);
      ctx.places = ctx.places.filter((p) => p.id !== 'don-trua' && p.id !== 'trua1');
      const { plan } = buildPlan(input({ must: ['don1', 'lak1'] }), ctx);
      return tripDays(plan).flatMap((d) => plan.slots[`${d}-trua` as '1-trua'] ?? []).sort();
    };

    it('beats an empty noon, on another day and with another main dish', () => {
      expect(noons([pot('lau-don', 'tay-bac-buon-don', ['Lẩu gà']), pot('lau-lak', 'ho-lak', ['Lẩu cá'])])).toEqual(['lau-don', 'lau-lak']);
    });

    it('is not the same main dish again', () => {
      expect(noons([pot('lau-don', 'tay-bac-buon-don', ['Lẩu cá']), pot('lau-lak', 'ho-lak', ['Lẩu cá'])])).toHaveLength(1);
    });

    it('is taken where there is something else to order', () => {
      const got = noons([
        pot('lau-don', 'tay-bac-buon-don', ['Lẩu gà']),
        pot('lau-lak-a', 'ho-lak', ['Lẩu cá']),
        pot('lau-lak-b', 'ho-lak', ['Lẩu ếch', 'Cơm lam']),
      ]);
      expect(got).toContain('lau-lak-b');
    });

    it('waits until there is no other place at all', () => {
      const got = noons([
        pot('lau-don', 'tay-bac-buon-don', ['Lẩu gà']),
        pot('lau-lak', 'ho-lak', ['Lẩu cá']),
        pot('com-lak', 'ho-lak', ['Cơm lam']),
      ]);
      expect(got).toEqual(['com-lak', 'lau-don']);
    });

    it('never follows a hotpot on the same day', () => {
      const ctx = fake([pot('lau-trua', 'trung-tam', ['Lẩu gà']), spot('lau-toi', 'trung-tam', 'an-uong', { meals: ['toi'], dishes: ['Lẩu cá'] })]);
      ctx.places = ctx.places.filter((p) => !/^(trua1|don-trua|toi\d)$/.test(p.id));
      const { plan } = buildPlan(input(), ctx);
      for (const d of tripDays(plan)) expect(ids(plan).length && placedIn(plan, d).filter((x) => x.id.startsWith('lau')).length, `day ${d}`).toBeLessThan(2);
    });
  });

  it('never drops a must-have silently', () => {
    const extra = [
      spot('unsure', 'trung-tam', 'buon-lang', { unverified: true }),
      spot('shut', 'trung-tam', 'buon-lang', { open: [{ days: [0], from: '08:00', to: '17:00' }] }),
      spot('long', 'trung-tam', 'thien-nhien', { durationMin: 600 }),
      spot('peak', 'xa', 'thien-nhien'),
    ];
    const ctx = fake(extra);
    ctx.drive = (a, b) => (a !== b && (a === 'peak' || b === 'peak') ? 150 : minutes(a, b));
    // 2027-01-18 là thứ Hai: ngày 1, 2 không có Chủ nhật.
    const { left, plan } = buildPlan(input({ startDate: '2027-01-18', must: ['unsure', 'shut', 'long', 'peak', 'gone', 'unsure'] }), ctx);
    expect(left).toEqual([
      { id: 'unsure', why: 'chua-chac' },
      { id: 'shut', why: 'dong-cua' },
      { id: 'long', why: 'het-gio' },
      { id: 'peak', why: 'qua-xa' },
      { id: 'gone', why: 'chua-chac' },
    ]);
    expect(ids(plan)).not.toContain('unsure');
  });

  it('is deterministic and does not change its input', () => {
    const ctx = fake([], ['lak1']);
    const q = input({ days: 3, must: ['t2'] });
    const copy = structuredClone([q, ctx.places]);
    expect(buildPlan(q, ctx)).toEqual(buildPlan(q, ctx));
    expect([q, ctx.places]).toEqual(copy);
  });

  it('can replace the current plan through applySuggested, keeping own items and notes', () => {
    const ctx = fake();
    let current = setNote(planOf({ '1-sang': ['t6'] }, 2, { people: 3 }), 't1', 'nhớ mang nón');
    current = addCustom(current, '1-toi', { title: 'Gọi về nhà', durationMin: 10 });
    const built = buildPlan(input({ days: 3 }), ctx).plan;
    const next = applySuggested(setDays(current, built.days), built, ctx.places, ctx.drive);
    for (const k of activeSlotKeys(3)) expect(next.slots[k]!.filter((id) => !id.startsWith('c_'))).toEqual(built.slots[k]);
    expect([next.people, next.notes.t1, next.custom.c_1?.title]).toEqual([3, 'nhớ mang nón', 'Gọi về nhà']);
  });

  it('does little work to rebuild on every tap with 80 places', () => {
    const many: Place[] = Array.from({ length: 80 }, (_, i) => {
      const base = world[i % world.length];
      return { ...base, id: `${base.id}-${i}`, startsAt: undefined, durationMin: 45 + (i % 4) * 15 };
    });
    const cluster = new Map(many.map((p) => [p.id, p.cluster]));
    let lookups = 0;
    const ctx: PlanContext = {
      places: many,
      drive: (a, b) => {
        lookups++;
        return a === b ? 0 : cluster.get(a) === cluster.get(b) ? 10 : 45;
      },
    };
    const { plan } = buildPlan(input({ days: 3, pace: 'day' }), ctx);
    // Đếm số lần tra giờ lái chứ không đo đồng hồ (máy bận là trượt). Lúc viết: 9.876 lần.
    expect(lookups).toBeLessThan(15_000);
    expect(daySummary(plan, 1 as DayNumber, ctx).driveMin).toBeGreaterThan(0);
  }, 20_000);
});

describe('buildPlan reads like a day someone would take', () => {
  const byId = new Map(PLACES.map((p) => [p.id, p]));
  const inSlot = (plan: Plan, key: string, category: Category) =>
    (plan.slots[key as '1-sang'] ?? []).filter((id) => byId.get(id)!.category === category);

  it('asked for food only, puts at most one snack stop in an afternoon', () => {
    for (const days of LENGTHS)
      for (const pace of PACES) {
        const { plan } = buildPlan(input({ days, pace, tastes: ['an-uong'] }), real);
        for (const d of tripDays(plan)) expect(inSlot(plan, `${d}-chieu`, 'an-uong').length, `${days} ${pace} day ${d}`).toBeLessThan(2);
      }
  });

  it('does not send anyone to a hotpot or beef dipping place for an afternoon snack', () => {
    const sitDown = (id: string) => /^(Lẩu|Bò nhúng) /.test(byId.get(id)!.dishes?.[0] ?? '');
    for (const days of LENGTHS)
      for (const pace of PACES) {
        const { plan } = buildPlan(input({ days, pace, tastes: ['an-uong'] }), real);
        for (const d of tripDays(plan)) expect(inSlot(plan, `${d}-chieu`, 'an-uong').filter(sitDown), `${days} ${pace} day ${d}`).toEqual([]);
      }
  });

  it('does not stack two visits in the morning and leave the afternoon of a full day empty', () => {
    const { plan } = buildPlan(input({ tastes: ['ca-phe'], pace: 'thong-tha' }), real);
    for (const d of [1, 2]) {
      const afternoon = (plan.slots[`${d}-chieu` as '1-chieu'] ?? []).filter((id) => byId.get(id)!.category !== 'an-uong');
      expect(afternoon.length, `day ${d}`).toBeGreaterThan(0);
    }
  });
});

describe('buildPlan and coffee-only places', () => {
  it('still seats someone at one in the evening, without calling it dinner', () => {
    const bar = spot('bar', 'trung-tam', 'ca-phe', { meals: ['trua', 'toi'], dishes: ['Cà phê robusta'], open: [{ from: '18:00', to: '23:00' }] });
    const { plan } = buildPlan(input({ tastes: ['ca-phe'] }), { places: [spot('t1', 'trung-tam'), bar], drive: minutes });
    const slots = Object.entries(plan.slots).filter(([, ids]) => ids.includes('bar')).map(([k]) => k.split('-')[1]);
    expect(slots).toEqual(['toi']);
  });
});

describe('buildPlan sends people to the places worth the trip', () => {
  const byId = new Map(PLACES.map((p) => [p.id, p]));
  const BIG = ['ho-lak', 'dray-nur', 'yok-don-voi', 'ako-dhong'];
  const ids = (plan: Plan) => Object.values(plan.slots).flat();
  const got = (plan: Plan, want: string[]) => want.filter((id) => ids(plan).includes(id));

  it('has all four in the default 2,5 and 3 day plans at every pace, three of them in 2 days', () => {
    for (const pace of PACES) {
      for (const days of [2.5, 3] as DayLength[]) expect(got(buildPlan(input({ days, pace }), real).plan, BIG), `${days} ${pace}`).toEqual(BIG);
      expect(got(buildPlan(input({ days: 2, pace }), real).plan, BIG).length, `2 ${pace}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps the three big sights of nature for someone who only asks for nature', () => {
    const want = ['ho-lak', 'dray-nur', 'yok-don-voi'];
    for (const days of LENGTHS)
      for (const pace of PACES) {
        const got3 = got(buildPlan(input({ days, pace, tastes: ['thien-nhien'] }), real).plan, want);
        expect(got3, `${days} ${pace}`).toEqual(want);
      }
  });

  it('puts what the traveller asked for and hearted ahead of the editor’s list', () => {
    const must = ['thac-dray-sap', 'ho-ea-kao'].filter((id) => byId.has(id));
    for (const days of LENGTHS) {
      const asked = buildPlan(input({ days, pace: 'thong-tha', must }), real);
      expect(got(asked.plan, must), `must ${days}`).toEqual(must);
      const hearted = buildPlan(input({ days, pace: 'thong-tha' }), { ...real, liked: new Set(must) });
      expect(got(hearted.plan, must), `liked ${days}`).toEqual(must);
    }
  });

  it('never serves the same dish twice in a trip', () => {
    const key = (id: string) => (byId.get(id)!.dishes?.[0] ?? byId.get(id)!.name).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const word = (id: string) => ['bun do', 'banh uot', 'ga nuong', 'bun gio', 'e de'].find((w) => key(id).includes(w)) ?? key(id);
    for (const days of LENGTHS)
      for (const pace of PACES)
        for (const tastes of [[], ['thien-nhien'], ['an-uong']] as Taste[][]) {
          const { plan } = buildPlan(input({ days, pace, tastes }), real);
          const meals = ids(plan).filter((id) => byId.get(id)!.category === 'an-uong');
          expect(new Set(meals.map(word)).size, `${days} ${pace} ${tastes} ${meals}`).toBe(meals.length);
          for (const d of tripDays(plan)) {
            const pots = placedIn(plan, d).filter((x) => key(x.id).startsWith('lau '));
            expect(pots.length, `${days} ${pace} ${tastes} day ${d}`).toBeLessThan(2);
          }
        }
  }, 20_000);
});

describe('buildPlan and sunset places', () => {
  const sunsets = PLACES.filter((p) => !p.hidden && isSunsetSpot(p)).map((p) => p.id);
  const at = (plan: Plan, id: string) => activeSlotKeys(plan.days).find((k) => plan.slots[k]?.includes(id));

  it('never puts one in the morning or at noon, whatever is asked for', () => {
    for (const days of LENGTHS)
      for (const pace of PACES)
        for (const id of sunsets) {
          const { plan, left } = buildPlan(input({ days, pace, must: [id], startDate: '2027-01-16' }), { ...real, liked: new Set([id]) });
          for (const s of sunsets) expect(at(plan, s) ?? '-chieu', `${days} ${pace} must ${id}: ${s}`).toMatch(/-(chieu|toi)$/);
          expect(!!at(plan, id) !== left.some((l) => l.id === id), `${days} ${pace} ${id}`).toBe(true);
        }
  }, 30_000);

  it('says there is no time left rather than using a morning', () => {
    const cafes = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => spot(`hh${i}`, 'trung-tam', 'ca-phe', { goodFor: ['hoang-hon'], bestSlot: 'chieu', durationMin: 120 }));
    const must = cafes.map((p) => p.id);
    const { plan, left } = buildPlan(input({ must }), fake(cafes));
    expect(left.length).toBeGreaterThan(0);
    for (const l of left) expect(l.why).toBe('het-gio');
    for (const id of must) expect(at(plan, id) ?? '-chieu').toMatch(/-chieu$/);
  });

  const seenOn = (plan: Plan, day: DayNumber, ctx = real) => dayHealth(plan, day, ctx).seen;

  it('watches the sunset at Dohoho when it is hearted, 2,5 days from 16 January 2027', () => {
    for (const pace of PACES) {
      const liked = new Set(['dohoho-cafe']);
      const { plan, left } = buildPlan(input({ days: 2.5, pace, must: [...liked], startDate: '2027-01-16' }), { ...real, liked });
      expect(left).toEqual([]);
      const key = at(plan, 'dohoho-cafe')!;
      expect(key, pace).toMatch(/^[12]-chieu$/);
      expect([...seenOn(plan, Number(key[0]) as DayNumber)], pace).toEqual(['dohoho-cafe']);
      check(plan, { ...real, liked }, pace);
    }
  });

  it('keeps the end of the afternoon for a sunset on every full day that has room for one', () => {
    for (const days of LENGTHS) {
      const { plan } = buildPlan(input({ days, startDate: '2027-01-16' }), real);
      for (const d of tripDays(plan).filter((x) => days !== 2.5 || x < 3)) expect(seenOn(plan, d).size, `${days} day ${d}`).toBe(1);
    }
  });

  // Thế giới dựng tay: cà phê ngắm hoàng hôn trong phố.
  const cafe = (id: string, patch: Partial<Place> = {}) => spot(id, 'trung-tam', 'ca-phe', { goodFor: ['hoang-hon'], bestSlot: 'chieu', ...patch });
  const seenIn = (plan: Plan, ctx: PlanContext) => tripDays(plan).flatMap((d) => [...seenOn(plan, d, ctx)]);

  it('takes a hearted one first, and stays within the number of sights of the pace', () => {
    const ctx = fake([cafe('a-hh'), cafe('b-hh'), cafe('z-hh')], ['z-hh']);
    for (const [pace, n] of [['thong-tha', 2], ['vua', 3], ['day', 5]] as const) {
      const { plan } = buildPlan(input({ pace }), ctx);
      check(plan, ctx, pace);
      expect(seenIn(plan, ctx), pace).toContain('z-hh');
      for (const d of tripDays(plan)) expect(placedIn(plan, d).filter((x) => ctx.places.find((p) => p.id === x.id)!.category !== 'an-uong').length).toBeLessThanOrEqual(n);
    }
  });

  it('goes without when the only one is far off the road, shut by then, or not a kind that was asked for', () => {
    const far = fake([cafe('far-hh')]);
    far.drive = (a, b) => (a !== b && [a, b].includes('far-hh') ? 45 : minutes(a, b));
    expect(seenIn(buildPlan(input(), far).plan, far)).toEqual([]);
    const shut = fake([cafe('shut-hh', { open: [{ from: '07:00', to: '17:00' }] })]);
    expect(seenIn(buildPlan(input(), shut).plan, shut)).toEqual([]);
    const other = fake([cafe('hh')]);
    expect(seenIn(buildPlan(input({ tastes: ['buon-lang'] }), other).plan, other)).toEqual([]);
  });

  it('has dinner at a sunset place after watching from another one', () => {
    const must = ['dohoho-cafe', 'tiem-nuong-doc-hoang-hon'];
    const { plan, left } = buildPlan(input({ days: 2.5, must, startDate: '2027-01-16' }), { ...real, liked: new Set(must) });
    expect(left).toEqual([]);
    expect(at(plan, must[1])).toBe(at(plan, must[0])!.replace('chieu', 'toi'));
    check(plan, real, 'dinner');
  });
});
