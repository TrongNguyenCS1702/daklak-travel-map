import { describe, expect, it } from 'vitest';
import type { Place } from '../data/types';
import { PLACES } from '../data/places';
import { daySummary, dayWarnings, type DayWarning, type PlanContext } from './daySummary';
import { DEFAULT_PLANS } from './defaultPlans';
import { driveMinutes } from './driveTime';
import { addCustom, type DayNumber, type Plan } from './itinerary';
import { reorderDay } from './optimize';
import { driveOf, mk, planOf, randomPlan, seeded } from './planFixtures';

const ctx = (places: Place[], table: Record<string, number> = {}): PlanContext => ({ places, drive: driveOf(table) });
// Một đường thẳng: bmt - a - b - c, mỗi đoạn 10 phút.
const line = { 'bmt a': 10, 'a b': 10, 'b c': 10, 'bmt b': 20, 'bmt c': 30, 'a c': 20 };
const abc = [mk('a'), mk('b'), mk('c')];

describe('reorderDay', () => {
  it('reorders within a slot and counts the way home in the saving', () => {
    const plan = planOf({ '1-sang': ['b', 'a', 'c'] });
    const snapshot = JSON.stringify(plan);
    // b,a,c: 20+10+20+30 = 80. Đi thẳng: 60.
    const r = reorderDay(plan, 1, ctx(abc, line))!;
    expect(r.savedMin).toBe(20);
    expect([['a', 'b', 'c'], ['c', 'b', 'a']]).toContainEqual(r.plan.slots['1-sang']);
    expect(Object.keys(r.plan.slots)).toEqual(Object.keys(plan.slots));
    expect(JSON.stringify(plan)).toBe(snapshot);
  });

  it('improves two slots together while every stop stays in its slot', () => {
    const places = ['a', 'b', 'c', 'd'].map((id) => mk(id));
    const table = { 'bmt a': 10, 'a b': 10, 'b c': 10, 'c d': 10, 'd bmt': 10 };
    const c: PlanContext = { places, drive: driveOf(table, 40) };
    const r = reorderDay(planOf({ '1-sang': ['b', 'a'], '1-chieu': ['d', 'c'] }), 1, c)!;
    expect(r.plan.slots['1-sang']).toEqual(['a', 'b']);
    expect(r.plan.slots['1-chieu']).toEqual(['c', 'd']);
    expect(r.savedMin).toBe(140 - 50);
  });

  it('keeps custom items where they are', () => {
    let plan = planOf({ '1-sang': ['b'] });
    plan = addCustom(plan, '1-sang', { title: 'Nghỉ', durationMin: 10 });
    plan = { ...plan, slots: { ...plan.slots, '1-sang': [...plan.slots['1-sang']!, 'a', 'c'] } };
    const r = reorderDay(plan, 1, ctx(abc, line))!;
    expect(r.plan.slots['1-sang']![1]).toBe('c_1');
  });

  it('says nothing under 10 minutes saved', () => {
    expect(reorderDay(planOf({ '1-sang': ['b', 'a', 'c'] }), 1, ctx(abc, { ...line, 'bmt a': 25 }))).toBeNull();
    expect(reorderDay(planOf({ '1-sang': ['a', 'b', 'c'] }), 1, ctx(abc, line))).toBeNull();
    expect(reorderDay(planOf({}), 1, ctx(abc))).toBeNull();
  });

  it('does not buy driving with a late tour or a closed door', () => {
    // Vòng ngắn nhất là a, b, c (hoặc ngược lại): b phải đứng giữa. Đang đi b trước thì kịp, đi giữa thì trễ.
    const table = { 'bmt a': 10, 'a b': 10, 'b c': 10, 'bmt c': 10 };
    const plan = planOf({ '1-sang': ['b', 'a', 'c'] });
    const run = (b: Partial<Place>) => reorderDay(plan, 1, { places: [mk('a'), mk('b', b), mk('c')], drive: driveOf(table, 40) });
    expect(run({})?.savedMin).toBe(100 - 40);
    expect(run({ startsAt: '08:10' })).toBeNull();
    expect(run({ open: [{ from: '07:00', to: '09:20' }] })).toBeNull();
  });

  it('leaves a slot with more than 7 entries alone', () => {
    const places = 'abcdefgh'.split('').map((id) => mk(id, { durationMin: 10 }));
    const table = { 'bmt a': 1, 'a b': 1 };
    const plan = planOf({ '1-sang': ['h', 'a', 'g', 'b', 'f', 'c', 'e', 'd'] });
    expect(reorderDay(plan, 1, { places, drive: driveOf(table, 30) })).toBeNull();
  });

  it('stays quick on a packed day', () => {
    const places = Array.from({ length: 28 }, (_, i) => mk(`p${i}`, { durationMin: 5 }));
    const rand = seeded(11);
    const table: Record<string, number> = {};
    for (const a of ['bmt', ...places.map((p) => p.id)]) for (const p of places) table[`${a} ${p.id}`] = 1 + Math.floor(rand() * 8);
    const at = (from: number) => places.slice(from, from + 7).map((p) => p.id);
    const plan = planOf({ '1-sang': at(0), '1-trua': at(7), '1-chieu': at(14), '1-toi': at(21) });
    const from = performance.now();
    const r = reorderDay(plan, 1, ctx(places, table));
    const ms = performance.now() - from;
    console.log(`reorderDay 28 stops: ${ms.toFixed(0)} ms, saved ${r?.savedMin}`);
    expect(ms).toBeLessThan(400);
  });
});

const signature = (w: DayWarning) => `${w.kind} ${'placeId' in w ? w.placeId : 'slot' in w ? w.slot : ''}`;

describe('reorder over many plans', () => {
  const check = (plan: Plan, c: PlanContext): number => {
    let found = 0;
    for (const day of [1, 2] as DayNumber[]) {
      const r = reorderDay(plan, day, c);
      if (!r) continue;
      found++;
      expect(r.savedMin).toBeGreaterThanOrEqual(10);
      expect(daySummary(r.plan, day, c).driveMin).toBe(daySummary(plan, day, c).driveMin - r.savedMin);
      const before = dayWarnings(plan, day, c).map(signature);
      expect(dayWarnings(r.plan, day, c).map(signature).filter((w) => !before.includes(w))).toEqual([]);
      for (const [k, list] of Object.entries(plan.slots)) {
        expect([...r.plan.slots[k as keyof Plan['slots']]!].sort()).toEqual([...list].sort());
      }
    }
    return found;
  };

  it('never adds driving or warnings, on real places', () => {
    const rand = seeded(5);
    const ids = PLACES.filter((p) => !p.hidden).map((p) => p.id);
    let found = 0;
    for (let n = 0; n < 60; n++) {
      found += check(randomPlan(rand, ids, 2, 4, n % 2 ? '2027-01-18' : undefined), { places: PLACES, drive: driveMinutes });
    }
    expect(found).toBeGreaterThan(10);
  });

  it('keeps the default plans valid', () => {
    for (const plan of Object.values(DEFAULT_PLANS)) check(plan, { places: PLACES, drive: driveMinutes });
  });
});
