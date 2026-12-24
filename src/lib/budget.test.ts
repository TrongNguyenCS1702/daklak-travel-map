import { describe, expect, it } from 'vitest';
import guide from '../content/guide.json';
import places from '../data/places.json';
import { formatMoney, parseMoney, SUGGESTIONS, suggestionsFor, totals } from './budget';
import { addToSlot, emptyPlan } from './itinerary';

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
  ])('reads %s', (text, value) => expect(parseMoney(text)).toBe(value));

  it('tells empty from wrong', () => {
    expect(parseMoney('   ')).toBeNull();
    for (const bad of ['abc', '6.00', '-5', '1e9', '600kk', '9999999999999']) expect(parseMoney(bad), bad).toBeUndefined();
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
  expect(t).toEqual({ total: 780000, perPerson: 260000, filled: 2, count: 3 });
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

  it('quotes only numbers found in the sourced data', () => {
    const data = JSON.stringify(guide) + JSON.stringify(places);
    for (const s of SUGGESTIONS) for (const n of s.numbers) expect(data, `${s.id} ${n}`).toContain(formatMoney(n).slice(0, -1));
  });
});
