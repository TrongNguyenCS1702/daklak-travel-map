import { describe, expect, it } from 'vitest';
import type { Place } from '../data/types';
import { activeSlotKeys, addToSlot, emptyPlan, SLOT_CAPACITY, slotLoad, upgradePlan, type Plan } from './itinerary';
import { openPlan } from './planLink';
import { slotStart, slotTimeline } from './timeline';

const mk = (id: string, durationMin: number) => ({ id, durationMin }) as Place;
const places = [mk('a', 60), mk('long', 250), mk('huge', 400), mk('b', 60)];
const drive = () => 20;
const planOf = (slots: Plan['slots']): Plan => ({ ...emptyPlan(2), slots: { ...emptyPlan(2).slots, ...slots } });

describe('the noon slot', () => {
  it('sits between morning and afternoon, also on the half day', () => {
    expect(activeSlotKeys(2).slice(0, 4)).toEqual(['1-sang', '1-trua', '1-chieu', '1-toi']);
    expect(activeSlotKeys(2.5).slice(-2)).toEqual(['3-sang', '3-trua']);
    expect(SLOT_CAPACITY.trua).toBe(150);
  });
  it('starts at 11:00, or when a long morning ends', () => {
    expect(slotStart(emptyPlan(2), '1-trua', places, drive)).toBe(660);
    expect(slotStart(planOf({ '1-sang': ['a'] }), '1-trua', places, drive)).toBe(660);
    // 7:30 + 20 + 250 = 12:00
    expect(slotStart(planOf({ '1-sang': ['long'] }), '1-trua', places, drive)).toBe(720);
    expect(slotTimeline(planOf({ '1-sang': ['long'], '1-trua': ['a'] }), '1-trua', places, drive)[0].arriveMin).toBe(740);
  });
  it('takes no time when empty and pushes the afternoon when it runs late', () => {
    // 7:30 + 20 + 400 = 14:30
    const late = planOf({ '1-sang': ['huge'] });
    expect(slotStart(late, '1-chieu', places, drive)).toBe(870);
    expect(slotStart(late, '1-toi', places, drive)).toBe(1080);
    expect(slotStart(planOf({ '1-sang': ['huge'], '1-trua': ['a'] }), '1-chieu', places, drive)).toBe(950);
    // trưa 12:00 + 20 + 60 = 13:20, chiều vẫn 13:30
    expect(slotStart(planOf({ '1-sang': ['long'], '1-trua': ['a'] }), '1-chieu', places, drive)).toBe(810);
  });
  it('lets the evening wait for noon when the afternoon is empty', () => {
    expect(slotStart(planOf({ '1-sang': ['huge'], '1-trua': ['huge'] }), '1-toi', places, drive)).toBeGreaterThan(1080);
  });
});

describe('the drive back to Buôn Ma Thuột', () => {
  const home = (plan: Plan, key: '1-sang' | '1-trua' | '1-toi') => slotLoad(plan, key, places, drive).legs.find((l) => l.to === 'bmt');

  it('counts in the last slot of the day that has something', () => {
    const morning = planOf({ '1-sang': ['a'] });
    expect(home(morning, '1-sang')).toEqual({ from: 'a', to: 'bmt', minutes: 20 });
    expect(slotLoad(morning, '1-sang', places, drive).usedMin).toBe(100);
    const two = addToSlot(morning, 'b', '1-trua');
    expect(home(two, '1-sang')).toBeUndefined();
    expect(home(two, '1-trua')).toEqual({ from: 'b', to: 'bmt', minutes: 20 });
    expect(home(two, '1-toi')).toBeUndefined();
  });
  it('leaves an empty noon with no time and no warning', () => {
    expect(slotLoad(planOf({ '1-sang': ['huge'] }), '1-trua', places, drive)).toMatchObject({ usedMin: 0, overloaded: false, legs: [] });
  });
});

describe('plans saved before the noon slot', () => {
  const known = new Set(['a', 'b']);
  const old = { v: 2, days: 2.5, slots: { '1-sang': ['a'], '3-sang': ['b'] }, unscheduled: [], custom: {}, notes: {} };

  it('loads unchanged from storage', () => {
    const plan = upgradePlan(old, known)!;
    expect(plan.slots).toMatchObject({ '1-sang': ['a'], '1-trua': [], '3-sang': ['b'], '3-trua': [] });
    expect(plan.unscheduled).toEqual([]);
  });
  it('loads unchanged from a #p= link', () => {
    const code = btoa(JSON.stringify({ v: 2, d: 2, s: { '1-sang': ['a'], '1-chieu': ['b'] }, u: [] }));
    const opened = openPlan(`#p=${code}`, null, known);
    expect(opened.linkError).toBe(false);
    expect(opened.incoming!.slots).toMatchObject({ '1-sang': ['a'], '1-trua': [], '1-chieu': ['b'] });
  });
});
