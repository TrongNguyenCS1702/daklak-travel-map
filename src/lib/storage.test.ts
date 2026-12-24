// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyPlan } from './itinerary';
import { LEGACY_KEY, loadStoredPlan, storePlan, STORAGE_KEY } from './storage';

const known = new Set(['a']);
const v1 = JSON.stringify({ v: 1, days: 2, slots: { '1-sang': ['a'] }, unscheduled: [] });

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('storage', () => {
  it('roundtrips a plan', () => {
    const plan = { ...emptyPlan(3), unscheduled: ['a'] };
    storePlan(plan);
    expect(loadStoredPlan(known)?.unscheduled).toEqual(['a']);
    expect(loadStoredPlan(known)?.days).toBe(3);
  });
  it('loadStoredPlan returns null on bad data', () => {
    expect(loadStoredPlan(known)).toBeNull();
    localStorage.setItem(STORAGE_KEY, '{not json');
    expect(loadStoredPlan(known)).toBeNull();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 3, days: 2, slots: {}, unscheduled: [] }));
    expect(loadStoredPlan(known)).toBeNull();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, days: 9, slots: {}, unscheduled: [] }));
    expect(loadStoredPlan(known)).toBeNull();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, days: 2, slots: 'x', unscheduled: [] }));
    expect(loadStoredPlan(known)).toBeNull();
  });
  it('returns null and does not throw when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(loadStoredPlan(known)).toBeNull();
    expect(() => storePlan(emptyPlan(2))).not.toThrow();
  });
  it('drops unknown ids when knownIds given', () => {
    storePlan({ ...emptyPlan(2), slots: { '1-sang': ['a', 'gone'] } });
    expect(loadStoredPlan(known)?.slots['1-sang']).toEqual(['a']);
  });
  it('reads a v1 plan when there is no v2 one, saves as v2 and keeps the v1 key', () => {
    localStorage.setItem(LEGACY_KEY, v1);
    const plan = loadStoredPlan(known)!;
    expect(plan.v).toBe(2);
    expect(plan.slots['1-sang']).toEqual(['a']);
    storePlan(plan);
    expect(STORAGE_KEY).toBe('dl-plan-v2');
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).v).toBe(2);
    expect(localStorage.getItem(LEGACY_KEY)).toBe(v1);
  });
  it('prefers the v2 plan over the v1 one', () => {
    localStorage.setItem(LEGACY_KEY, v1);
    storePlan(emptyPlan(3));
    expect(loadStoredPlan(known)).toEqual(emptyPlan(3));
  });
});
