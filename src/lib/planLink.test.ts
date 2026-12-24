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

  it('uses the link directly only when it is the plan already stored here', () => {
    const o = openPlan(link(shared), { ...emptyPlan(2), slots: { '1-sang': ['a'] } }, known);
    expect(o.own.slots['1-sang']).toEqual(['a']);
    expect(o.incoming).toBeNull();
    expect(o.dropHash).toBe(true);
  });

  it.each([
    ['nothing stored', null],
    ['stored plan has no place', emptyPlan(3)],
  ])('still shows the link as a received plan when %s', (_, stored) => {
    const o = openPlan(link(shared), stored, known);
    expect(o.incoming?.slots['1-sang']).toEqual(['a']);
    expect(o.dropHash).toBe(false);
  });

  it.each([
    ['notes', { notes: { a: 'x' } }],
    ['a start date', { startDate: '2027-01-15' }],
    ['a group size', { people: 2 }],
  ])('does not overwrite a stored plan that only has %s', (_, extra) => {
    const stored: Plan = { ...emptyPlan(2), ...extra };
    const o = openPlan(link(shared), stored, known);
    expect(o.own).toEqual(stored);
    expect(o.incoming).not.toBeNull();
  });

  it('drops unknown ids from the link', () => {
    const o = openPlan(link({ ...emptyPlan(2), slots: { '1-sang': ['a', 'gone'] } }), null, known);
    expect(o.incoming!.slots['1-sang']).toEqual(['a']);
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
  const item = { title: 'Ăn trưa', durationMin: 60 };
  const base: Plan = { ...emptyPlan(2), unscheduled: ['a', 'c_1'], custom: { c_1: item } };

  it('notices custom items, notes, start date and group size', () => {
    expect(samePlan(base, { ...base, custom: { c_1: { ...item, title: 'Ăn tối' } } })).toBe(false);
    expect(samePlan(base, { ...base, custom: { c_1: { ...item, durationMin: 90 } } })).toBe(false);
    expect(samePlan(base, { ...base, notes: { a: 'x' } })).toBe(false);
    expect(samePlan(base, { ...base, notes: { c_1: 'x' } })).toBe(false);
    expect(samePlan(base, { ...base, startDate: '2027-01-15' })).toBe(false);
    expect(samePlan(base, { ...base, people: 2 })).toBe(false);
    expect(samePlan(base, { ...base, dayStart: { 1: 420 } })).toBe(false);
    expect(samePlan(base, { ...base, dayStart: { 1: 450 } })).toBe(true);
  });

  it('ignores the internal id of a custom item', () => {
    expect(samePlan(base, { ...base, unscheduled: ['a', 'c_9'], custom: { c_9: item } })).toBe(true);
  });

  it('ignores missing empty slots but not order, slot or day count', () => {
    const a: Plan = { ...emptyPlan(2), slots: { '1-sang': ['a', 'b'] } };
    expect(samePlan(a, { ...a, slots: { ...emptyPlan(2).slots, '1-sang': ['a', 'b'] } })).toBe(true);
    expect(samePlan(a, { ...a, slots: { '1-sang': ['b', 'a'] } })).toBe(false);
    expect(samePlan(a, { ...a, slots: { '1-chieu': ['a', 'b'] } })).toBe(false);
    expect(samePlan(a, { ...a, days: 3 })).toBe(false);
  });
});
