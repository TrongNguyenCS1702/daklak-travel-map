import { describe, expect, it } from 'vitest';
import { GUIDE } from '../content/guide';
import { formatMoney, parseMoney, rowAmount, SUGGESTIONS, suggestionsFor, totals, type BudgetRow } from './budget';
import { addToSlot, emptyPlan, MAX_PEOPLE, upgradePlan } from './itinerary';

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
  expect(t).toEqual({ total: 780000, perPerson: 260000, rounded: false, filled: 2, count: 3 });
});

it('rounds an uneven split up to the next 1.000đ', () => {
  const rows: BudgetRow[] = [{ id: 'r1', name: 'Xe', amount: 1_000_000, per: 'chia' }];
  expect(totals(rows, 3)).toMatchObject({ perPerson: 334000, rounded: true });
  expect(totals(rows, 4)).toMatchObject({ perPerson: 250000, rounded: false });
});

it('recomputes an automatic row for the head count, only within what the source prices', () => {
  const tour: BudgetRow = { id: 'r1', name: 'Tour', amount: 1_500_000, per: 'chia', goiY: 'yok-don-tour', auto: true };
  expect(rowAmount(tour, 3)).toBe(2_150_000);
  expect(totals([tour], 3)).toMatchObject({ total: 2_150_000, filled: 1 });
  expect(rowAmount(tour, 10)).toBe(6_700_000);
  expect(rowAmount(tour, 11)).toBeNull();
  expect(totals([tour], 11)).toMatchObject({ total: 0, filled: 0 });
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

  it.each(SUGGESTIONS)('quotes $id from its own guide fact', (s) => {
    const own = facts.filter((f) => f.sourceIds?.includes(s.sourceId) && (!s.placeId || f.placeIds?.includes(s.placeId)));
    expect(own.filter((f) => s.numbers.every((n) => says(f.detail ?? '', n)))).not.toHaveLength(0);
  });

  it('limits the Yok Đôn tour to the group size the source states', () => {
    const fact = facts.find((f) => f.label === 'Tour voi Yok Đôn')!;
    expect(fact.detail).toContain(`tối đa ${SUGGESTIONS.find((s) => s.id === 'yok-don-tour')!.maxPeople} khách`);
  });
});
