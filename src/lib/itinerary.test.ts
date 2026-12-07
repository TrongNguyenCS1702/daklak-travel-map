import { describe, it, expect } from 'vitest';
import {
  activeSlotKeys, addToPlan, emptyPlan, movePlace, setDays, slotLoad, type Plan,
} from './itinerary';
import type { Place } from '../data/types';

const mk = (id: string, durationMin: number, bestSlot: Place['bestSlot'] = 'sang'): Place =>
  ({ id, durationMin, bestSlot, lngLat: [108, 12] }) as Place;
const drive = (a: string, b: string) => (a === b ? 0 : 30);

describe('itinerary', () => {
  it('activeSlotKeys counts', () => {
    expect(activeSlotKeys(2)).toHaveLength(6);
    expect(activeSlotKeys(2.5)).toHaveLength(7);
    expect(activeSlotKeys(2.5)).toContain('3-sang');
    expect(activeSlotKeys(3)).toHaveLength(9);
  });

  it('addToPlan uses bestSlot', () => {
    const p = addToPlan(emptyPlan(2), mk('a', 60, 'chieu'));
    expect(p.slots['1-chieu']).toEqual(['a']);
  });

  it('addToPlan ignores duplicates', () => {
    const once = addToPlan(emptyPlan(2), mk('a', 60));
    expect(addToPlan(once, mk('a', 60))).toBe(once);
  });

  it('addToPlan moves to next day when first day is full, then unscheduled', () => {
    const big = [mk('a', 200), mk('b', 200), mk('c', 200)];
    let p = emptyPlan(2);
    for (const x of big) p = addToPlan(p, x, big);
    expect(p.slots['1-sang']).toEqual(['a']);
    expect(p.slots['2-sang']).toEqual(['b']);
    expect(p.unscheduled).toEqual(['c']);
  });

  it('addToPlan puts place in unscheduled when every slot is full', () => {
    const p = addToPlan(emptyPlan(2), mk('x', 300, 'bat-ky'));
    expect(p.unscheduled).toEqual(['x']);
  });

  it('addToPlan bat-ky takes first slot with room', () => {
    expect(addToPlan(emptyPlan(2), mk('x', 60, 'bat-ky')).slots['1-sang']).toEqual(['x']);
  });

  it('movePlace reorders within slot', () => {
    const plan: Plan = { ...emptyPlan(2), slots: { '1-sang': ['a', 'b', 'c'] } };
    expect(movePlace(plan, 'c', '1-sang', 0).slots['1-sang']).toEqual(['c', 'a', 'b']);
    expect(movePlace(plan, 'a', 'unscheduled', 0).unscheduled).toEqual(['a']);
  });

  it('setDays moves overflow to unscheduled', () => {
    const plan: Plan = { ...emptyPlan(3), slots: { '1-sang': ['a'], '3-sang': ['b'], '3-toi': ['c'] }, unscheduled: ['z'] };
    const p = setDays(plan, 2);
    expect(p.unscheduled).toEqual(['z', 'b', 'c']);
    expect(p.slots['3-sang']).toBeUndefined();
    expect(setDays(plan, 2.5).unscheduled).toEqual(['z', 'c']);
  });

  it('setDays 2→3 keeps everything in place', () => {
    const plan: Plan = { ...emptyPlan(2), slots: { '1-sang': ['a'], '2-toi': ['b'] } };
    const p = setDays(plan, 3);
    expect(p.slots['1-sang']).toEqual(['a']);
    expect(p.slots['2-toi']).toEqual(['b']);
    expect(p.unscheduled).toEqual([]);
  });

  it('slotLoad counts drive from bmt for morning', () => {
    const places = [mk('a', 60)];
    const plan: Plan = { ...emptyPlan(2), slots: { '1-sang': ['a'] } };
    const l = slotLoad(plan, '1-sang', places, drive);
    expect(l.legs).toEqual([{ from: 'bmt', to: 'a', minutes: 30 }]);
    expect(l.usedMin).toBe(90);
    expect(l.capacityMin).toBe(240);
  });

  it('slotLoad chains from previous slot and returns to bmt at end of day', () => {
    const places = [mk('a', 60), mk('b', 60)];
    const plan: Plan = { ...emptyPlan(2), slots: { '1-sang': ['a'], '1-toi': ['b'] } };
    const l = slotLoad(plan, '1-toi', places, drive);
    expect(l.legs.map((x) => [x.from, x.to])).toEqual([['a', 'b'], ['b', 'bmt']]);
    expect(l.usedMin).toBe(120);
  });

  it('slotLoad flags overloaded when above capacity', () => {
    const places = [mk('a', 220)];
    const plan: Plan = { ...emptyPlan(2), slots: { '1-sang': ['a'] } };
    expect(slotLoad(plan, '1-sang', places, drive).overloaded).toBe(true);
  });
});
