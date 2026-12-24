// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyPlan } from './itinerary';
import { loadStoredPlan, storePlan, STORAGE_KEY } from './storage';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('storage', () => {
  it('roundtrips a plan', () => {
    const plan = { ...emptyPlan(3), unscheduled: ['a'] };
    storePlan(plan);
    expect(loadStoredPlan()?.unscheduled).toEqual(['a']);
    expect(loadStoredPlan()?.days).toBe(3);
  });
  it('loadStoredPlan returns null on bad data', () => {
    expect(loadStoredPlan()).toBeNull();
    localStorage.setItem(STORAGE_KEY, '{not json');
    expect(loadStoredPlan()).toBeNull();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 2, days: 2, slots: {}, unscheduled: [] }));
    expect(loadStoredPlan()).toBeNull();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, days: 9, slots: {}, unscheduled: [] }));
    expect(loadStoredPlan()).toBeNull();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, days: 2, slots: 'x', unscheduled: [] }));
    expect(loadStoredPlan()).toBeNull();
  });
  it('returns null and does not throw when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(loadStoredPlan()).toBeNull();
    expect(() => storePlan(emptyPlan(2))).not.toThrow();
  });
  it('drops unknown ids when knownIds given', () => {
    storePlan({ ...emptyPlan(2), slots: { '1-sang': ['a', 'gone'] } });
    expect(loadStoredPlan(new Set(['a']))?.slots['1-sang']).toEqual(['a']);
  });
});
