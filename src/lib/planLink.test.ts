import { describe, expect, it } from 'vitest';
import { emptyPlan, type Plan } from './itinerary';
import { openPlan, samePlan } from './planLink';
import { encodePlan } from './shareCodec';

const known = new Set(['a', 'b']);
const shared: Plan = { ...emptyPlan(2), slots: { ...emptyPlan(2).slots, '1-sang': ['a'] } };
const mine: Plan = { ...emptyPlan(3), unscheduled: ['b'] };
const link = (plan: Plan) => `#p=${encodePlan(plan)}`;

describe('openPlan', () => {
  it('keeps my plan and offers the shared one when they differ', () => {
    const o = openPlan(link(shared), mine, known);
    expect(o.incoming?.slots['1-sang']).toEqual(['a']);
    expect(o.own).toEqual(mine);
    expect(o.dropHash).toBe(false);
    expect(o.linkError).toBe(false);
  });

  it.each([
    ['nothing stored', null],
    ['stored plan has no place', emptyPlan(3)],
    ['stored plan is the same', { v: 1 as const, days: 2 as const, slots: { '1-sang': ['a'] }, unscheduled: [] }],
  ])('uses the link directly when %s', (_, stored) => {
    const o = openPlan(link(shared), stored, known);
    expect(o.own.slots['1-sang']).toEqual(['a']);
    expect(o.incoming).toBeNull();
    expect(o.dropHash).toBe(true);
  });

  it('drops unknown ids from the link', () => {
    const o = openPlan(link({ ...emptyPlan(2), slots: { '1-sang': ['a', 'gone'] } }), null, known);
    expect(o.own.slots['1-sang']).toEqual(['a']);
  });

  it.each(['#p=@@@', '#p=', '#p=eyJ2IjoxLCJk'])('reports the broken link %s and keeps my plan', (hash) => {
    const o = openPlan(hash, mine, known);
    expect(o).toEqual({ own: mine, incoming: null, linkError: true, dropHash: true });
  });

  it('starts from the stored plan, or an empty one, without a link', () => {
    expect(openPlan('', mine, known)).toEqual({ own: mine, incoming: null, linkError: false, dropHash: false });
    expect(openPlan('#khac', null, known).own).toEqual(emptyPlan(2));
  });
});

describe('samePlan', () => {
  it('ignores missing empty slots but not order, slot or day count', () => {
    const a: Plan = { v: 1, days: 2, slots: { '1-sang': ['a', 'b'] }, unscheduled: [] };
    expect(samePlan(a, { ...a, slots: { ...emptyPlan(2).slots, '1-sang': ['a', 'b'] } })).toBe(true);
    expect(samePlan(a, { ...a, slots: { '1-sang': ['b', 'a'] } })).toBe(false);
    expect(samePlan(a, { ...a, slots: { '1-chieu': ['a', 'b'] } })).toBe(false);
    expect(samePlan(a, { ...a, days: 3 })).toBe(false);
  });
});
