import * as plan from './itinerary';
import { describe, it, expect } from 'vitest';
import {
  activeSlotKeys, addCustom, addToPlan, addToSlot, emptyPlan, movePlace, placeAt, removeFromPlan,
  setDays, setNote, slotLoad, updateCustom, upgradePlan, type Plan,
} from './itinerary';
import type { Place } from '../data/types';

const mk = (id: string, durationMin: number, bestSlot: Place['bestSlot'] = 'sang'): Place =>
  ({ id, durationMin, bestSlot, lngLat: [108, 12] }) as Place;
const drive = (a: string, b: string) => (a === b ? 0 : 30);

describe('itinerary', () => {
  it('activeSlotKeys counts', () => {
    expect(activeSlotKeys(2)).toHaveLength(8);
    expect(activeSlotKeys(2.5)).toHaveLength(10);
    expect(activeSlotKeys(2.5)).toContain('3-sang');
    expect(activeSlotKeys(3)).toHaveLength(12);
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
    expect(l.legs).toEqual([{ from: 'bmt', to: 'a', minutes: 30 }, { from: 'a', to: 'bmt', minutes: 30 }]);
    expect(l.usedMin).toBe(120);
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

const lunch = { title: 'Ăn trưa', durationMin: 60 };
const withLunch = (): Plan => addCustom(emptyPlan(2), '1-sang', lunch);

describe('custom items and notes', () => {
  it('addCustom puts a new item with its own id in the slot', () => {
    const p = addCustom(withLunch(), '1-sang', { title: '  Trả xe  ', durationMin: 1 });
    const ids = p.slots['1-sang']!;
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    expect(ids.every((id) => id.startsWith('c_'))).toBe(true);
    expect(p.custom[ids[1] as `c_${string}`]).toEqual({ title: 'Trả xe', durationMin: 5 });
  });

  it('addCustom ignores a blank title, a slot outside the trip and a 31st item', () => {
    const empty = emptyPlan(2);
    expect(addCustom(empty, '1-sang', { title: '  ', durationMin: 60 })).toBe(empty);
    expect(addCustom(empty, '3-sang', lunch)).toBe(empty);
    let p = empty;
    for (let i = 0; i < 30; i++) p = addCustom(p, 'unscheduled', lunch);
    expect(Object.keys(p.custom)).toHaveLength(30);
    expect(addCustom(p, 'unscheduled', lunch)).toBe(p);
  });

  it('updateCustom changes only what is given and within limits', () => {
    const p = withLunch();
    const id = p.slots['1-sang']![0] as `c_${string}`;
    const next = updateCustom(p, id, { title: 'x'.repeat(100), durationMin: 9999 });
    expect(next.custom[id]).toEqual({ title: 'x'.repeat(80), durationMin: 720 });
    expect(updateCustom(p, id, { title: ' ' })).toBe(p);
    expect(updateCustom(p, 'c_missing', { title: 'y' })).toBe(p);
  });

  it('setNote caps the length and removes a blank note', () => {
    const p = setNote(emptyPlan(2), 'a', 'y'.repeat(400));
    expect(p.notes.a).toHaveLength(300);
    expect(setNote(p, 'a', '  ').notes).toEqual({});
    expect(setNote(p, 'a', p.notes.a)).toBe(p);
  });

  it('removing a custom item deletes it and its note; a place keeps its note', () => {
    const p = withLunch();
    const id = p.slots['1-sang']![0];
    const gone = removeFromPlan(setNote(p, id, 'n'), id);
    expect([gone.custom, gone.notes]).toEqual([{}, {}]);
    const place = setNote(addToSlot(emptyPlan(2), 'a', '1-toi'), 'a', 'n');
    expect(removeFromPlan(place, 'a').notes).toEqual({ a: 'n' });
  });

  it('setDays keeps custom items, notes, date and group size', () => {
    const p: Plan = { ...setNote(withLunch(), 'a', 'n'), startDate: '2027-01-15', people: 2 };
    expect(setDays(p, 3)).toMatchObject({ custom: p.custom, notes: p.notes, startDate: '2027-01-15', people: 2 });
  });

  it('placeAt and addToSlot find and move a stop', () => {
    const p = addToSlot(emptyPlan(2), 'a', '1-chieu');
    expect(placeAt(p, 'a')).toBe('1-chieu');
    expect(placeAt(p, 'b')).toBeNull();
    const moved = addToSlot(p, 'a', 'unscheduled');
    expect(placeAt(moved, 'a')).toBe('unscheduled');
    expect(moved.slots['1-chieu']).toEqual([]);
    expect(addToSlot(p, 'a', '1-chieu')).toBe(p);
    expect(addToSlot(p, 'a', '3-toi')).toBe(p);
    expect(addToSlot(p, 'c_missing', '1-sang')).toBe(p);
  });

  it('slotLoad times a custom item without driving to it', () => {
    const places = [mk('a', 60), mk('b', 60)];
    let p = addToSlot(emptyPlan(2), 'a', '1-sang');
    p = addToSlot(addCustom(p, '1-sang', lunch), 'b', '1-sang');
    p = addCustom(p, '1-toi', lunch);
    const l = slotLoad(p, '1-sang', places, drive);
    expect(l.legs.map((x) => [x.from, x.to])).toEqual([['bmt', 'a'], ['a', 'b']]);
    expect(l.usedMin).toBe(240);
  });

  it('slotLoad starts from the last place even when a later slot only has custom items', () => {
    const places = [mk('a', 60), mk('b', 60)];
    let p = addToSlot(emptyPlan(2), 'a', '1-sang');
    p = addToSlot(addCustom(p, '1-chieu', lunch), 'b', '1-toi');
    expect(slotLoad(p, '1-toi', places, drive).legs[0]).toEqual({ from: 'a', to: 'b', minutes: 30 });
  });

  it('slotLoad has no drive for a day made only of custom items', () => {
    const p = addCustom(emptyPlan(2), '1-toi', lunch);
    expect(slotLoad(p, '1-toi', [], () => 30)).toMatchObject({ usedMin: 60, legs: [] });
  });

  it('addToPlan counts custom items as time used', () => {
    const p = addCustom(emptyPlan(2), '1-sang', { title: 'Dài', durationMin: 240 });
    expect(addToPlan(p, mk('a', 60)).slots['2-sang']).toEqual(['a']);
  });
});

describe('upgradePlan', () => {
  const known = new Set(['a', 'b', 'c']);
  const v2 = (extra: object) => ({ v: 2, days: 2, slots: {}, unscheduled: [], custom: {}, notes: {}, ...extra });

  it('upgrades a v1 plan and fills the slots of the trip', () => {
    const p = upgradePlan({ v: 1, days: 2, slots: { '1-sang': ['a'] }, unscheduled: ['b'] }, known);
    expect(p).toEqual({ ...emptyPlan(2), slots: { ...emptyPlan(2).slots, '1-sang': ['a'] }, unscheduled: ['b'] });
  });

  it.each([
    null, 5, 'x', [], {}, { v: 3, days: 2, slots: {}, unscheduled: [] },
    { v: 1, days: 9, slots: {}, unscheduled: [] },
    { v: 1, days: 2, slots: [], unscheduled: [] },
    { v: 1, days: 2, slots: {}, unscheduled: 'a' },
  ])('returns null for %j', (raw) => {
    expect(upgradePlan(raw, known)).toBeNull();
  });

  it('keeps the first copy of an id and moves slots outside the trip to unscheduled', () => {
    const p = upgradePlan(
      v2({ slots: { '3-sang': ['c', 'a'], '1-sang': ['a', 'a', 'gone', 7], '9-x': ['b'] }, unscheduled: ['a', 'b'] }),
      known,
    )!;
    expect(p.slots['1-sang']).toEqual(['a']);
    expect(p.slots['3-sang']).toBeUndefined();
    expect(p.unscheduled).toEqual(['b', 'c']);
  });

  it('cleans custom items and notes to their limits', () => {
    const p = upgradePlan(
      v2({
        slots: { '1-sang': ['c_long', 'c_bad', 'c_none', 'a'] },
        custom: {
          c_long: { title: 't'.repeat(100), durationMin: 1 },
          c_big: { title: ' Ngủ ', durationMin: 5000 },
          c_bad: { title: '', durationMin: 30 },
          c_nan: { title: 'x', durationMin: 'y' },
          nope: { title: 'x', durationMin: 30 },
        },
        notes: { a: 'n'.repeat(400), c_long: 'ok', c_bad: 'orphan', gone: 'x', b: 5 },
      }),
      known,
    )!;
    expect(p.custom).toEqual({
      c_long: { title: 't'.repeat(80), durationMin: 5 },
      c_big: { title: 'Ngủ', durationMin: 720 },
    });
    expect(p.slots['1-sang']).toEqual(['c_long', 'a']);
    expect(p.unscheduled).toEqual(['c_big']);
    expect(p.notes).toEqual({ a: 'n'.repeat(300), c_long: 'ok' });
  });

  it('keeps at most 30 custom items', () => {
    const custom = Object.fromEntries(Array.from({ length: 35 }, (_, i) => [`c_${i}`, lunch]));
    const p = upgradePlan(v2({ custom }), known)!;
    expect(Object.keys(p.custom)).toHaveLength(30);
    expect(p.unscheduled).toHaveLength(30);
  });

  it('keeps a valid start date and group size, drops invalid ones', () => {
    expect(upgradePlan(v2({ startDate: '2027-01-15', people: 20 }), known)).toMatchObject({ startDate: '2027-01-15', people: 20 });
    for (const [startDate, people] of [['2027-02-30', 0], ['15/01/2027', 21], [5, 2.5]]) {
      const p = upgradePlan(v2({ startDate, people }), known)!;
      expect('startDate' in p || 'people' in p).toBe(false);
    }
  });
});

describe('day start', () => {
  const base = plan.emptyPlan(2);

  it('is stored only when it differs from 7:30, rounded and kept between 5:00 and 10:00', () => {
    expect(plan.setDayStart(base, 1, 420).dayStart).toEqual({ 1: 420 });
    expect(plan.setDayStart(base, 2, 100).dayStart).toEqual({ 2: 300 });
    expect(plan.setDayStart(base, 2, 900.4).dayStart).toEqual({ 2: 600 });
    expect(plan.setDayStart(base, 1, 450)).toBe(base);
    expect(plan.setDayStart(base, 1, NaN)).toBe(base);
    expect('dayStart' in plan.setDayStart(plan.setDayStart(base, 1, 420), 1, 450)).toBe(false);
  });

  it('is cleaned when read back', () => {
    const raw = { ...base, dayStart: { 1: 420, 2: 450, 3: 299, 4: 400, x: 400 } };
    expect(plan.upgradePlan(raw, new Set())!.dayStart).toEqual({ 1: 420 });
    for (const bad of [{ 1: 420.5 }, { 1: '420' }, 'x', [420], { 1: 601 }])
      expect('dayStart' in plan.upgradePlan({ ...base, dayStart: bad }, new Set())!, JSON.stringify(bad)).toBe(false);
  });
});

describe('untrusted ids', () => {
  const read = (json: string) => plan.upgradePlan(JSON.parse(json), new Set(['a']))!;

  it('keeps only short, plain custom ids', () => {
    const item = '{"title":"T","durationMin":30}';
    const p = read(`{"v":2,"days":2,"slots":{},"unscheduled":[],"custom":{"c_ok-1":${item},"c_":${item},"c_has space":${item},"c_${'x'.repeat(17)}":${item}}}`);
    expect(Object.keys(p.custom)).toEqual(['c_ok-1']);
  });

  it('ignores "__proto__" keys in custom items and notes', () => {
    const p = read('{"v":2,"days":2,"slots":{"1-sang":["__proto__","a"]},"unscheduled":["__proto__"],"custom":{"__proto__":{"title":"T","durationMin":30}},"notes":{"__proto__":"x","a":"ghi"}}');
    expect(p.slots['1-sang']).toEqual(['a']);
    expect(p.unscheduled).toEqual([]);
    expect(p.custom).toEqual({});
    expect(p.notes).toEqual({ a: 'ghi' });
    expect(Object.getPrototypeOf(p.notes)).toBe(Object.prototype);
  });
});
