import { describe, expect, it } from 'vitest';
import { GUIDE } from '../content/guide';
import { defaultTimes, defOf, formatRange, formatTotal, parseMoney, formatMoney, priceRow, resolveSuggestion, rowAmount, SUGGESTIONS, suggestionsFor, totals, type BudgetRow, planCosts } from './budget';
import { PLACES } from '../data/places';
import { daySummary } from './daySummary';
import { DEFAULT_PLANS } from './defaultPlans';
import { driveMinutes } from './driveTime';
import { addToSlot, emptyPlan, MAX_PEOPLE, upgradePlan, type Plan } from './itinerary';

describe('parseMoney', () => {
  it.each([
    ['600.000', 600000],
    ['600000', 600000],
    ['600k', 600000],
    [' 600 K ', 600000],
    ['1.600.000đ', 1600000],
    ['1,5tr', 1500000],
    ['600,000', 600000],
    ['0', 0],
    ['1tr5', 1500000],
    ['1tr250', 1250000],
    ['1,5 triệu', 1500000],
    ['2 Triệu', 2000000],
  ])('reads %s', (text, value) => expect(parseMoney(text)).toBe(value));

  it('tells empty from wrong', () => {
    expect(parseMoney('   ')).toBeNull();
    for (const bad of ['abc', '6.00', '-5', '1e9', '600kk', '1,5tr5', '1tr2345', '9999999999999']) expect(parseMoney(bad), bad).toBeUndefined();
  });
});

it('writes money the Vietnamese way', () => expect(formatMoney(1600000)).toBe('1.600.000đ'));

it('adds shared and per-person rows, then splits', () => {
  const t = totals(
    [
      { id: 'r1', name: 'Xe', amount: 600000, per: 'chia' },
      { id: 'r2', name: 'Vé', amount: 60000, per: 'moi' },
      { id: 'r3', name: 'Phòng', amount: null, per: 'chia' },
    ],
    3,
  );
  expect(t).toEqual({ low: 780000, high: 780000, perLow: 260000, perHigh: 260000, ranged: false, rounded: false, missing: ['phòng'] });
});

it('rounds an uneven split up to the next 1.000đ', () => {
  const rows: BudgetRow[] = [{ id: 'r1', name: 'Xe', amount: 1_000_000, per: 'chia' }];
  expect(totals(rows, 3)).toMatchObject({ perLow: 334000, rounded: true });
  expect(totals(rows, 4)).toMatchObject({ perLow: 250000, rounded: false });
});

it('recomputes an automatic row for the head count, only within what the source prices', () => {
  const tour: BudgetRow = { id: 'r1', name: 'Tour', amount: 1_500_000, per: 'chia', goiY: 'yok-don-tour', auto: true };
  expect(rowAmount(tour, 3)).toBe(2_150_000);
  expect(totals([tour], 3)).toMatchObject({ low: 2_150_000, missing: [] });
  expect(rowAmount(tour, 10)).toBe(6_700_000);
  expect(rowAmount(tour, 11)).toBeNull();
  expect(totals([tour], 11)).toMatchObject({ low: 0, missing: ['tour'] });
  expect(rowAmount({ ...tour, auto: undefined }, 3)).toBe(1_500_000);
});

it('shares one head-count maximum with the saved plan', () => {
  expect(MAX_PEOPLE).toBe(20);
  const read = (people: number) => upgradePlan({ ...emptyPlan(2), people }, new Set())!.people;
  expect(read(MAX_PEOPLE)).toBe(MAX_PEOPLE);
  expect(read(MAX_PEOPLE + 1)).toBeUndefined();
});

describe('suggestions', () => {
  const planWith = (id: string) => addToSlot(emptyPlan(2), id, '1-sang');

  it('offers place prices only for places in the plan', () => {
    const none = suggestionsFor(emptyPlan(2), 2).map((s) => s.id);
    expect(none).toContain('thue-o-to');
    expect(none).not.toContain('yok-don-tour');
    const yok = suggestionsFor(planWith('yok-don-voi'), 2);
    expect(yok.map((s) => s.id)).toEqual(expect.arrayContaining(['yok-don-tour', 'yok-don-ve']));
  });

  it('computes the Yok Đôn tour for the group and leaves ranges empty', () => {
    const at = (people: number) => suggestionsFor(planWith('yok-don-voi'), people).find((s) => s.id === 'yok-don-tour')!;
    expect(at(2).amount).toBe(1500000);
    expect(at(3).amount).toBe(2150000);
    expect(at(2).hint).toContain('24/12/2026');
    expect(suggestionsFor(emptyPlan(2), 2).find((s) => s.id === 'thue-o-to')!.amount).toBeNull();
  });

  const facts = GUIDE.flatMap((s) => s.blocks.flatMap((b) => ('items' in b ? b.items : [])));
  const says = (text: string, n: number) =>
    new RegExp(`(?<![\\d.])${formatMoney(n).slice(0, -1).replace(/\./g, '\\.')}(?!\\.?\\d)`).test(text);

  it.each(SUGGESTIONS.filter((s) => !s.retired))('quotes $id from its own guide fact', (s) => {
    const own = facts.filter((f) => f.sourceIds?.includes(s.sourceId) && (!s.placeId || f.placeIds?.includes(s.placeId)));
    expect(own.filter((f) => s.numbers.every((n) => says(`${f.price ?? ''} ${f.detail ?? ''}`, n)))).not.toHaveLength(0);
  });

  it('limits the Yok Đôn tour to the group size the source states', () => {
    const fact = facts.find((f) => f.label === 'Tour voi Yok Đôn')!;
    expect(fact.detail).toContain(`tối đa ${SUGGESTIONS.find((s) => s.id === 'yok-don-tour')!.maxPeople} khách`);
  });
});

describe('price ranges', () => {
  const car: BudgetRow = { id: 'r1', name: 'Ô tô', amount: null, per: 'chia', goiY: 'thue-o-to', donVi: true };

  it('takes the days and nights from the plan length', () => {
    expect([2, 2.5, 3].map((d) => defaultTimes('ngày', d as 2))).toEqual([2, 3, 3]);
    expect([2, 2.5, 3].map((d) => defaultTimes('đêm', d as 2))).toEqual([1, 2, 2]);
  });

  it('carries low and high from the source, times the days', () => {
    expect(priceRow(car, 2, 2)).toMatchObject({ unit: 'ngày', times: 2, heads: 1, price: [600_000, 1_100_000], total: [1_200_000, 2_200_000] });
    expect(priceRow({ ...car, times: 4 }, 2, 2).total).toEqual([2_400_000, 4_400_000]);
  });

  it('multiplies a per person price by the head count', () => {
    const coach: BudgetRow = { id: 'r2', name: 'Xe khách', amount: null, per: 'moi', goiY: 'xe-khach' };
    expect(priceRow(coach, 3, 2)).toMatchObject({ times: 1, heads: 3, total: [960_000, 1_500_000] });
  });

  it('keeps the group price when the way of counting is switched', () => {
    expect(priceRow({ ...car, per: 'moi' }, 2, 2)).toMatchObject({ price: [300_000, 550_000], total: [1_200_000, 2_200_000] });
  });

  it('lets a typed amount replace the range', () => {
    expect(priceRow({ ...car, amount: 700_000 }, 2, 3).total).toEqual([2_100_000, 2_100_000]);
  });

  it('keeps an amount saved by the earlier version as the whole price', () => {
    const old: BudgetRow = { id: 'r1', name: 'Ô tô', amount: 1_500_000, per: 'chia', goiY: 'thue-o-to' };
    expect(priceRow(old, 2, 3)).toMatchObject({ times: 1, total: [1_500_000, 1_500_000] });
  });

  it('totals low and high and names what has no number', () => {
    const t = totals([car, { id: 'r2', name: 'Vé máy bay', amount: null, per: 'moi' }, { id: 'r3', name: ' ', amount: null, per: 'chia' }], 2, 2);
    expect(t).toMatchObject({ low: 1_200_000, high: 2_200_000, perLow: 600_000, perHigh: 1_100_000, ranged: true, missing: ['vé máy bay', 'khoản 3'] });
  });

  it('writes ranges and totals', () => {
    expect(formatRange(600_000, 1_100_000)).toBe('600.000–1.100.000đ');
    expect(formatTotal(2_100_000, 3_000_000)).toBe('Khoảng 2,1–3,0 triệu');
    expect(formatTotal(2_140_000, 2_960_000)).toBe('Khoảng 2,1–3,0 triệu');
    expect(formatTotal(120_000, 180_000)).toBe('Khoảng 120.000–180.000đ');
    expect(formatTotal(40_000, 1_200_000)).toBe('Khoảng 40.000–1.200.000đ');
    expect(formatTotal(2_150_000, 2_150_000)).toBe('2.150.000đ');
  });
});

describe('suggestions from the places-to-stay research', () => {
  const at = (id: string, people = 2) => resolveSuggestion(SUGGESTIONS.find((s) => s.id === id)!, people);
  const offered = (placeId?: string) => suggestionsFor(placeId ? addToSlot(emptyPlan(2), placeId, '1-sang') : emptyPlan(2), 2).map((s) => s.id);

  it('counts a boat for every two people, only with Hồ Lắk in the plan', () => {
    expect(offered()).not.toContain('thuyen-ho-lak');
    expect(offered('ho-lak')).toContain('thuyen-ho-lak');
    expect([1, 2, 3, 5].map((n) => at('thuyen-ho-lak', n).amount)).toEqual([150_000, 150_000, 300_000, 450_000]);
    expect(at('thuyen-ho-lak', 3).hint).toMatch(/300\.000đ cho 3 người/);
    expect(at('thuyen-ho-lak').hint).toContain('25/12/2026');
  });

  it('offers hotel nights by class and lunch at Yok Đôn, not the 2024 room range', () => {
    expect(offered()).toEqual(expect.arrayContaining(['phong-pho-thong', 'phong-kha']));
    expect(offered()).not.toContain('phong');
    expect(offered('yok-don-voi')).toContain('com-yok-don');
    expect(at('phong-pho-thong').hint).toContain('470.000-1.080.000đ một đêm');
    expect(at('xe-khach').hint).toContain('320.000-500.000đ');
  });

  it('still prices a stored row of a range that is no longer offered', () => {
    const old: BudgetRow = { id: 'r1', name: 'Phòng khách sạn (1 đêm)', amount: null, per: 'chia', goiY: 'phong' };
    expect(priceRow(old, 2, 2).total).toEqual([300_000, 900_000]);
  });
});

describe('tickets written on a place page', () => {
  const priced = PLACES.filter((p) => p.category !== 'luu-tru' && /\d\.\d{3}/.test(p.ticket ?? ''));

  it.each(priced.map((p) => p.id))('counts %s in the trip cost', (id) => {
    const { rows, missing } = planCosts(addToSlot(emptyPlan(2), id, '1-sang'), 2);
    expect(rows.length).toBeGreaterThan(0);
    expect(missing).toEqual([]);
  });

  it('leaves out only what the data says is free', () => {
    const { missing } = planCosts(addToSlot(addToSlot(addToSlot(emptyPlan(2), 'da-voi-me', '1-sang'), 'buon-jun', '1-sang'), 'bun-do-thu', '1-toi'), 2);
    expect(missing).toEqual(['Buôn Jun (nhà dài M\'Nông bên hồ Lắk)', 'Bún đỏ Thu']);
  });
});

describe('every price the list can show', () => {
  const all = [...SUGGESTIONS, ...PLACES.flatMap((p) => defOf(`diem:${p.id}`) ?? [])];

  it('has no NaN, no undefined and no backwards range', () => {
    for (const def of all) {
      for (const people of [1, 2, 3, 7, 11, 20]) {
        const s = resolveSuggestion(def, people);
        const row = priceRow({ id: 'x', name: s.name, amount: s.amount, per: s.per, goiY: s.id, auto: s.auto }, people, 3);
        const said = `${s.hint} ${s.note} ${row.price?.join() ?? ''} ${row.total?.join() ?? ''}`;
        expect(said, def.id).not.toMatch(/NaN|undefined|null|Infinity/);
        for (const [, low, high] of said.matchAll(/([\d.]+)[-–]([\d.]+)đ/g)) {
          expect(Number(low.replace(/\./g, '')), `${def.id}: ${low}-${high}`).toBeLessThan(Number(high.replace(/\./g, '')));
        }
        if (row.total) expect(row.total[0], def.id).toBeLessThanOrEqual(row.total[1]);
      }
    }
  });

  it('prints a single price as one number', () => {
    expect(resolveSuggestion(SUGGESTIONS.find((s) => s.id === 'phong-kha')!, 2).hint).toContain('Tham khảo 1.050.000đ một đêm');
  });
});

describe('rental prices', () => {
  const costs = GUIDE.find((s) => s.id === 'chi-phi')!.blocks.flatMap((b) => ('items' in b ? b.items : []));

  it.each([
    ['thue-xe-may', 'Thuê xe máy'],
    ['thue-o-to', 'Thuê ô tô tự lái'],
    ['dray-sap', 'Thác Dray Sáp'],
    ['kotam', 'Khu du lịch KoTam'],
    ['troh-bu', 'Vườn Troh Bư'],
    ['suoi-ong', 'Khu du lịch Suối Ong'],
  ])('%s is the range the guide gives under "%s"', (id, label) => {
    const fact = costs.find((f) => f.label === label)!;
    const def = SUGGESTIONS.find((s) => s.id === id)!;
    const stated = /(\d[\d.]*\d)(?:-(\d[\d.]*\d))?đ/.exec(fact.detail!)!;
    expect(def.numbers).toEqual([stated[1], stated[2]].filter(Boolean).map((n) => Number(n!.replace(/\./g, ''))));
    expect(fact.sourceIds).toContain(def.sourceId);
  });

  it.each([['kotam', 'Khu du lịch KoTam'], ['troh-bu', 'Vườn Troh Bư']])('%s says its sources disagree, in the costs and in the guide', (id, label) => {
    expect(resolveSuggestion(SUGGESTIONS.find((s) => s.id === id)!, 2).hint).toContain('các nguồn ghi khác nhau');
    expect(costs.find((f) => f.label === label)!.detail).toContain('các nguồn ghi khác nhau');
  });
});

describe('the money line of a day', () => {
  it('adds up to the rows the budget takes from the same plan', () => {
    const ctx = { places: PLACES, drive: driveMinutes };
    for (const plan of Object.values(DEFAULT_PLANS)) {
      for (const people of [1, 2, 3]) {
        for (const day of [1, 2, 3] as const) {
          const only: Plan = { ...plan, people, slots: Object.fromEntries(Object.entries(plan.slots).filter(([k]) => k[0] === String(day))) };
          const { rows, missing } = planCosts(only, people);
          const { cost } = daySummary(only, day, ctx);
          const sum = totals(rows, people, plan.days);
          if (cost) expect([cost.from, cost.to, cost.missing.length], `${plan.days} ngày ${day}`).toEqual([sum.perLow, sum.perHigh, missing.length]);
          else expect(rows).toEqual([]);
        }
      }
    }
  });
});
