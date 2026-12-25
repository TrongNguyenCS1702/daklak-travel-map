import { describe, expect, it } from 'vitest';
import type { PlanContext } from './daySummary';
import { freeTime } from './freeTime';
import { driveOf, mk, planOf } from './planFixtures';
import { todayState, type TodayLog, type TodayState } from './today';

const day = '2027-01-16';
const open = (to: string) => [{ from: '07:00', to }];
// Mọi chặng 20 phút. a 13:30–15:00, ăn tối n 18:00: rời a muộn nhất 17:40.
const places = [
  mk('a', { durationMin: 90 }),
  mk('n', { category: 'an-uong', meals: ['toi'], open: open('22:00') }),
  mk('g', { open: open('22:00') }),
  mk('shut', { open: open('13:00') }),
  mk('unknown'),
  mk('boat', { open: open('22:00'), board: { lngLat: [108, 12], label: 'bến' } }),
  mk('tour', { open: open('22:00'), startsAt: '08:00' }),
  mk('hid', { open: open('22:00'), hidden: true }),
];
const ctx: PlanContext = { places, drive: driveOf({}, 20) };
const plan = planOf({ '1-chieu': ['a'], '1-toi': ['n'] }, 2, { startDate: day });

const see = (min: number, more: Omit<TodayLog, 'date'>, p = plan, c = ctx) => {
  const log = { date: day, ...more };
  const state = todayState(p, { date: day, min }, log, c);
  return freeTime(p, state as Extract<TodayState, { phase: 'dang-di' }>, c);
};
// Tới a lúc 12:30.
const atA = { done: [], at: 'a', leftAt: 730 };

describe('freeTime', () => {
  it('at a stop: counts from arrival plus the stay, and only offers places that really fit', () => {
    const free = see(760, atA)!;
    expect([free.finishMin, free.minutes, free.next]).toEqual([840, 220, 'n']);
    expect(free.ideas.map((i) => i.id)).toEqual(['g']);
    expect(free.ideas[0]).toMatchObject({ extraMin: 20, until: 1320 });
    expect(free.ideas[0].plan.slots['1-chieu']).toEqual(['a', 'g']);
  });

  it('counts from now once the visit is over', () => {
    expect(see(900, atA)!.finishMin).toBe(900);
  });

  it('just finished a stop and not gone yet: counts from now, from that stop', () => {
    const free = see(840, { done: ['a'], leftAt: 840 })!;
    expect([free.from, free.finishMin, free.minutes]).toEqual(['a', undefined, 220]);
    expect(free.ideas.map((i) => i.id)).toEqual(['g']);
  });

  it('says nothing under an hour, on the road, or before going anywhere', () => {
    expect(see(1001, atA)).toBeUndefined(); // còn 59 phút
    expect(see(1000, atA)).toBeDefined();
    expect(see(850, { done: ['a'], to: 'n', leftAt: 840 })).toBeUndefined();
    expect(see(480, { done: [] })).toBeUndefined();
  });

  it('still says how long is free when nothing fits', () => {
    const none = { ...ctx, places: places.filter((p) => p.id !== 'g') };
    expect(see(760, atA, plan, none)).toMatchObject({ minutes: 220, ideas: [] });
  });

  it('does not offer what is already in the plan', () => {
    const p = planOf({ '1-chieu': ['a'], '1-toi': ['n'], '2-sang': ['g'] }, 2, { startDate: day });
    expect(see(760, atA, p)!.ideas).toEqual([]);
  });
});
