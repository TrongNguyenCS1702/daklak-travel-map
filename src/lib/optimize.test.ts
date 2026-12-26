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

  it('does little work on a packed day', () => {
    const places = Array.from({ length: 28 }, (_, i) => mk(`p${i}`, { durationMin: 5 }));
    const rand = seeded(11);
    const table: Record<string, number> = {};
    for (const a of ['bmt', ...places.map((p) => p.id)]) for (const p of places) table[`${a} ${p.id}`] = 1 + Math.floor(rand() * 8);
    const at = (from: number) => places.slice(from, from + 7).map((p) => p.id);
    const plan = planOf({ '1-sang': at(0), '1-trua': at(7), '1-chieu': at(14), '1-toi': at(21) });
    const c = ctx(places, table);
    let lookups = 0;
    const r = reorderDay(plan, 1, {
      ...c,
      drive: (a, b) => {
        lookups++;
        return c.drive(a, b);
      },
    });
    expect(r).not.toBeNull();
    // Đếm số lần tra giờ lái chứ không đo đồng hồ (máy bận là trượt). Lúc viết: 8.045 lần.
    expect(lookups).toBeLessThan(12_000);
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
  }, 20_000);

  it('keeps the default plans valid', () => {
    for (const plan of Object.values(DEFAULT_PLANS)) check(plan, { places: PLACES, drive: driveMinutes });
  }, 20_000);
});

describe('reorder keeps the evening sensible', () => {
  // Vòng ngắn nhất a, b, c hoặc c, b, a; lịch đang là b, a, c.
  const table = { 'bmt a': 10, 'a b': 10, 'b c': 10, 'bmt c': 10 };
  const run = (patch: Record<string, Partial<Place>>, slot: '1-sang' | '1-chieu', list: string[]) =>
    reorderDay(planOf({ [slot]: list }), 1, {
      places: ['a', 'b', 'c'].map((id) => mk(id, patch[id])),
      drive: driveOf(table, 40),
    });

  it('never pulls a sunset spot earlier', () => {
    // Một chiều: chỉ vòng bmt, a, b, c là ngắn, và nó đưa a (đang đứng cuối) lên đầu.
    const forward = ['bmt a', 'a b', 'b c', 'c bmt'];
    const drive = (x: string, y: string) => (forward.includes(`${x} ${y}`) ? 10 : 40);
    const places = [mk('a', { goodFor: ['hoang-hon'], bestSlot: 'chieu' }), mk('b'), mk('c')];
    const r = reorderDay(planOf({ '1-chieu': ['b', 'c', 'a'] }), 1, { places, drive });
    expect(r === null || r.plan.slots['1-chieu']![0] !== 'a').toBe(true);
  });

  it('never leaves nature for after dark', () => {
    // Vòng ngắn duy nhất đưa thác c xuống cuối chiều: 13:30 + 240 phút cà phê là đã quá 17:56.
    const forward = ['bmt a', 'a b', 'b c', 'c bmt'];
    const drive = (x: string, y: string) => (forward.includes(`${x} ${y}`) ? 10 : 40);
    const places = [mk('a', { durationMin: 200, category: 'ca-phe' }), mk('b', { category: 'ca-phe' }), mk('c', { durationMin: 20 })];
    const r = reorderDay(planOf({ '1-chieu': ['c', 'a', 'b'] }), 1, { places, drive });
    expect(r === null || r.plan.slots['1-chieu']![2] !== 'c').toBe(true);
  });

  it('finds the best order that keeps a morning tour on time, over many tables', () => {
    const ids = 'abcdefg'.split('');
    const places = ids.map((id) => mk(id, { durationMin: id === 'a' ? 60 : 15, ...(id === 'g' && { startsAt: '09:30' }) }));
    const perms = (l: string[]): string[][] =>
      l.length < 2 ? [l] : l.flatMap((h, i) => perms([...l.slice(0, i), ...l.slice(i + 1)]).map((x) => [h, ...x]));
    const all = perms(ids);
    const plan = planOf({ '1-sang': ['a', 'g', 'b', 'c', 'd', 'e', 'f'] });
    for (let seed = 1; seed <= 25; seed++) {
      const rand = seeded(seed);
      const t: Record<string, number> = {};
      for (const x of ['bmt', ...ids]) for (const y of ids) if (x < y || x === 'bmt') t[`${x} ${y}`] = 10 + Math.floor(rand() * 20);
      const drive = driveOf(t);
      const length = (l: string[]) => ['bmt', ...l].reduce((s, id, i) => s + drive(id, l[i] ?? 'bmt'), 0);
      /** Phút phải chờ tour; null là tới trễ. */
      const wait = (l: string[]) => {
        let clock = 450;
        let from = 'bmt';
        for (const id of l) {
          clock += drive(from, id);
          from = id;
          if (id === 'g') return clock <= 570 ? 570 - clock : null;
          clock += id === 'a' ? 60 : 15;
        }
        return null;
      };
      // Buổi sáng 240 phút: chờ tour cũng chiếm giờ, không được quá giờ hơn lịch đang có.
      const used = (l: string[]) => length(l) + wait(l)! + 150;
      const current = plan.slots['1-sang']!;
      expect(wait(current)).not.toBeNull();
      const room = Math.max(240, used(current));
      const best = Math.min(...all.filter((l) => wait(l) !== null && used(l) <= room).map(length));
      const now = length(current);
      const got = reorderDay(plan, 1, { places, drive });
      expect(now - (got?.savedMin ?? 0), `seed ${seed}`).toBe(now - best >= 10 ? best : now);
    }
  }, 20_000);
});

describe('reorder with a tour that only fits early', () => {
  it('is not crowded out by shorter orders that reach the tour late', () => {
    // Đường ngắn là a..f, chen g vào giữa c, d, e đều rẻ; nhưng tour 8:40 chỉ kịp nếu g đứng đầu hoặc thứ hai.
    const table: Record<string, number> = {};
    const chain = ['bmt', 'a', 'b', 'c', 'd', 'e', 'f', 'bmt'];
    chain.slice(1).forEach((id, i) => (table[`${chain[i]} ${id}`] = 5));
    for (const id of ['c', 'd', 'e']) table[`${id} g`] = 5;
    table['a g'] = table['b g'] = 20;
    const places = 'abcdefg'.split('').map((id) => mk(id, { durationMin: 30, ...(id === 'g' && { startsAt: '08:40' }) }));
    const plan = planOf({ '1-sang': ['a', 'g', 'c', 'b', 'e', 'd', 'f'] });
    const r = reorderDay(plan, 1, { places, drive: driveOf(table, 40) })!;
    expect(r.plan.slots['1-sang']).toEqual(['a', 'g', 'b', 'c', 'd', 'e', 'f']);
    expect(r.savedMin).toBe(125 - 70);
  });
});

describe('a place that is shut all day', () => {
  // 18/1/2027, ngày 3 của chuyến bắt đầu 16/1, là thứ Hai.
  const museum = mk('m', { open: [{ from: '08:00', to: '17:00', days: [0, 2, 3, 4, 5, 6] }] });
  const places = [mk('a'), mk('b'), museum];
  const day3 = (ids: string[]) => planOf({ '3-sang': ids }, 3, { startDate: '2027-01-16' });

  it('is no reason to offer a new order', () => {
    // Chỉ đổi chỗ bảo tàng đang nghỉ mới đỡ được đường.
    const table = { 'bmt a': 10, 'a m': 60, 'm b': 60, 'bmt b': 10, 'a b': 10, 'bmt m': 10 };
    expect(reorderDay(day3(['a', 'm', 'b']), 3, ctx(places, table))).toBeNull();
    // Ngày mở cửa thì vẫn đề nghị.
    expect(reorderDay(planOf({ '1-sang': ['a', 'm', 'b'] }, 3, { startDate: '2027-01-16' }), 1, ctx(places, table))).not.toBeNull();
  });

  it('stays where it is while the others are reordered', () => {
    const table = { 'bmt a': 40, 'bmt b': 10, 'a b': 10, 'bmt m': 10, 'a m': 10, 'b m': 40, 'bmt c': 40, 'a c': 10, 'b c': 40, 'c m': 10 };
    const found = reorderDay(day3(['a', 'b', 'c', 'm']), 3, ctx([...places, mk('c')], table));
    expect(found!.plan.slots['3-sang']![3]).toBe('m');
  });
});
