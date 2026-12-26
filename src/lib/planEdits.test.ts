import { describe, expect, it } from 'vitest';
import type { Place } from '../data/types';
import { durationLabel } from './format';
import { applySuggested } from './applySuggested';
import { emptyPlan, stepPlace, type Plan } from './itinerary';
import { planStops } from './planStops';

const mk = (id: string, durationMin = 60): Place =>
  ({ id, durationMin, bestSlot: 'sang', lngLat: [108, 12] }) as Place;
const places = [mk('a'), mk('b'), mk('c'), mk('d'), mk('long', 230)];
const drive = () => 10;

describe('durationLabel', () => {
  it('says hours and minutes when a half hour would round the timeline away', () => {
    expect(durationLabel(75)).toBe('~1 giờ 15');
    expect(durationLabel(100)).toBe('~1 giờ 40');
    expect(durationLabel(90)).toBe('~1 giờ 30');
    expect(durationLabel(120)).toBe('~2 giờ');
    expect(durationLabel(45)).toBe('~45 phút');
    expect(durationLabel(180)).toBe('nửa buổi');
    expect(durationLabel(360)).toBe('cả ngày');
  });
});

describe('stepPlace', () => {
  const plan: Plan = { ...emptyPlan(2), slots: { ...emptyPlan(2).slots, '1-sang': ['a', 'b'], '1-toi': ['c'] }, unscheduled: ['d'] };
  it('swaps inside a slot, then crosses into the neighbouring slot of the same day', () => {
    expect(stepPlace(plan, 'a', 1).slots['1-sang']).toEqual(['b', 'a']);
    const down = stepPlace(plan, 'b', 1);
    expect(down.slots['1-sang']).toEqual(['a']);
    expect(down.slots['1-trua']).toEqual(['b']);
    const up = stepPlace(plan, 'c', -1);
    expect(up.slots['1-chieu']).toEqual(['c']);
    expect(stepPlace(down, 'b', 1).slots['1-chieu']).toEqual(['b']);
  });
  it('stops at the ends of the day and reorders the unscheduled list', () => {
    expect(stepPlace(plan, 'a', -1)).toBe(plan);
    expect(stepPlace(plan, 'c', 1)).toBe(plan);
    expect(stepPlace(plan, 'd', 1)).toBe(plan);
    expect(stepPlace({ ...plan, unscheduled: ['d', 'long'] }, 'long', -1).unscheduled).toEqual(['long', 'd']);
  });
});

describe('applySuggested', () => {
  const suggestion: Plan = {
    ...emptyPlan(2),
    slots: { ...emptyPlan(2).slots, '1-sang': ['a', 'ghost'], '2-sang': ['long'] },
    notes: { a: 'gợi ý', b: 'gợi ý b' },
    dayStart: { 1: 420 },
  };
  const mine: Plan = {
    ...emptyPlan(2),
    slots: { ...emptyPlan(2).slots, '1-sang': ['b'], '1-toi': ['c_1'], '2-sang': ['c_2'] },
    unscheduled: ['d', 'c_3'],
    custom: { c_1: { title: 'Ăn tối', durationMin: 60 }, c_2: { title: 'Ngủ bù', durationMin: 60 }, c_3: { title: 'Mua quà', durationMin: 30 } },
    notes: { a: 'của tôi', c_1: 'nhớ' },
    startDate: '2027-01-15',
    people: 2,
  };
  it('keeps notes, own items, date and people; own items without room go to unscheduled', () => {
    const next = applySuggested(mine, suggestion, places, drive);
    expect(next.slots['1-sang']).toEqual(['a']);
    expect(next.slots['1-toi']).toEqual(['c_1']);
    expect(next.slots['2-sang']).toEqual(['long']);
    expect(next.unscheduled.sort()).toEqual(['c_2', 'c_3', 'd']);
    expect(next.custom).toEqual(mine.custom);
    expect(next.notes).toEqual({ a: 'của tôi', b: 'gợi ý b', c_1: 'nhớ' });
    expect(next).toMatchObject({ startDate: '2027-01-15', people: 2, dayStart: { 1: 420 } });
  });
});

describe('planStops', () => {
  it('leaves out hidden places and keeps the numbering unbroken', () => {
    const plan: Plan = { ...emptyPlan(2), slots: { ...emptyPlan(2).slots, '1-sang': ['h', 'a'] } };
    expect(planStops(plan, [...places, { ...mk('h'), hidden: true }])).toEqual([{ day: 1, id: 'a', order: 1 }]);
  });

  it('lists places of every day with their order, leaving out own items', () => {
    const plan: Plan = {
      ...emptyPlan(2),
      slots: { ...emptyPlan(2).slots, '1-sang': ['a', 'c_1'], '1-toi': ['b'], '2-chieu': ['c'] },
      custom: { c_1: { title: 'x', durationMin: 30 } },
    };
    expect(planStops(plan)).toEqual([
      { day: 1, id: 'a', order: 1 },
      { day: 1, id: 'b', order: 2 },
      { day: 2, id: 'c', order: 1 },
    ]);
  });
});
