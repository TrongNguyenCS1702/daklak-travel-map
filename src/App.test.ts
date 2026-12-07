import { afterEach, describe, expect, it } from 'vitest';
import { initialPlan } from './App';
import { emptyPlan } from './lib/itinerary';
import { encodePlan } from './lib/shareCodec';
import { storePlan } from './lib/storage';

const known = new Set(['a', 'b']);
afterEach(() => localStorage.clear());

describe('initialPlan load order', () => {
  it('prefers a valid #p= hash over localStorage', () => {
    storePlan({ ...emptyPlan(3), unscheduled: ['b'] });
    const code = encodePlan({ ...emptyPlan(2), slots: { '1-sang': ['a', 'gone'] } });
    const p = initialPlan(`#p=${code}`, known);
    expect(p.days).toBe(2);
    expect(p.slots['1-sang']).toEqual(['a']);
  });
  it('falls back to localStorage when the hash is garbage', () => {
    storePlan({ ...emptyPlan(3), unscheduled: ['b'] });
    expect(initialPlan('#p=@@@', known).days).toBe(3);
    expect(initialPlan('', known).unscheduled).toEqual(['b']);
  });
  it('starts empty when nothing is stored', () => {
    expect(initialPlan('', known)).toEqual(emptyPlan(2));
  });
});
