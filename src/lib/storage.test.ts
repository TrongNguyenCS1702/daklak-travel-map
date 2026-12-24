// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyPlan } from './itinerary';
import { DAMAGED_KEY, forgetPlan, LEGACY_KEY, loadStoredPlan, readStorage, storePlan, STORAGE_KEY } from './storage';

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

describe('damaged storage', () => {
  it('keeps the raw string under a backup key and falls back to the v1 plan', () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    localStorage.setItem(LEGACY_KEY, v1);
    const read = readStorage(known);
    expect(read.damaged).toBe(true);
    expect(read.plan?.slots['1-sang']).toEqual(['a']);
    expect(localStorage.getItem(DAMAGED_KEY)).toBe('{not json');
  });
  it('never writes over a damaged plan that has no copy, and keeps every different copy', () => {
    localStorage.setItem(STORAGE_KEY, '{one');
    storePlan(emptyPlan(2));
    expect(localStorage.getItem(DAMAGED_KEY)).toBe('{one');
    localStorage.setItem(STORAGE_KEY, '{two');
    readStorage(known);
    expect(localStorage.getItem(DAMAGED_KEY)).toBe('{one');
    expect(localStorage.getItem(`${DAMAGED_KEY}-2`)).toBe('{two');
  });
  it('leaves the plan alone when the copy cannot be written', () => {
    localStorage.setItem(STORAGE_KEY, '{one');
    const set = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k.startsWith(DAMAGED_KEY)) throw new Error('full');
      set.call(this, k, v);
    });
    storePlan(emptyPlan(2));
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{one');
  });
  it('is not damaged when nothing or a readable plan is stored', () => {
    expect(readStorage(known)).toEqual({ plan: null, damaged: false });
    storePlan(emptyPlan(2));
    expect(readStorage(known).damaged).toBe(false);
  });
  it('ignores __proto__ and odd ids in own items and notes', () => {
    localStorage.setItem(
      STORAGE_KEY,
      '{"v":2,"days":2,"slots":{"1-sang":["__proto__","c_1","constructor"]},"unscheduled":["toString"],' +
        '"custom":{"__proto__":{"title":"x","durationMin":30},"c_1":{"title":"ok","durationMin":30},"d_1":{"title":"x","durationMin":30},"c_xxxxxxxxxxxxxxxxx":{"title":"x","durationMin":30}},' +
        '"notes":{"__proto__":"x","constructor":"x","c_1":"ghi"}}',
    );
    const plan = loadStoredPlan(known)!;
    expect(Object.keys(plan.custom)).toEqual(['c_1']);
    expect(Object.getPrototypeOf(plan.custom)).toBe(Object.prototype);
    expect(plan.slots['1-sang']).toEqual(['c_1']);
    expect(plan.unscheduled).toEqual([]);
    expect(plan.notes).toEqual({ c_1: 'ghi' });
    expect(Object.getPrototypeOf(plan.notes)).toBe(Object.prototype);
  });
});

describe('forgetPlan', () => {
  it('removes the stored plan even when it was written with another key order', () => {
    const plan = { ...emptyPlan(2), unscheduled: ['a'] };
    const { days, ...rest } = plan;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...rest, days }));
    forgetPlan(plan);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe('empty v1 plan left by the old site', () => {
  const empty = (extra: object = {}) =>
    JSON.stringify({ v: 1, days: 2, slots: { '1-sang': [], '2-chieu': [] }, unscheduled: [], ...extra });

  it('counts as no plan at all, and nothing is written', () => {
    localStorage.setItem(LEGACY_KEY, empty());
    const set = vi.spyOn(Storage.prototype, 'setItem');
    expect(readStorage(known)).toEqual({ plan: null, damaged: false });
    expect(set).not.toHaveBeenCalled();
  });
  it.each([
    ['a slot', { slots: { '1-sang': ['a'] } }],
    ['the unscheduled list', { unscheduled: ['a'] }],
  ])('still upgrades a v1 plan with something in %s', (_, extra) => {
    localStorage.setItem(LEGACY_KEY, empty(extra));
    expect(readStorage(known).plan?.v).toBe(2);
  });
  it('keeps an empty v2 plan as the user’s own', () => {
    localStorage.setItem(LEGACY_KEY, v1);
    storePlan(emptyPlan(2));
    expect(readStorage(known).plan).toEqual(emptyPlan(2));
  });
});
