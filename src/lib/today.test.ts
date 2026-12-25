import { describe, expect, it } from 'vitest';
import { addCustom } from './itinerary';
import { todayState, type TodayState } from './today';
import type { PlanContext } from './daySummary';
import { driveOf, mk, planOf } from './planFixtures';

// Mọi chặng 20 phút, xuất phát 7:30: a 7:50–8:50, b 9:10–10:10, m 11:20–12:20, c 13:50–14:50, về 15:10.
const places = [mk('a'), mk('b'), mk('m', { category: 'an-uong' }), mk('c'), mk('x', { durationMin: 330 })];
const ctx: PlanContext = { places, drive: driveOf({}, 20) };
const plan = planOf({ '1-sang': ['a', 'b'], '1-trua': ['m'], '1-chieu': ['c'] }, 2, { startDate: '2027-01-16' });

type Going = Extract<TodayState, { phase: 'dang-di' }>;
const going = (s: TodayState): Going => {
  expect(s.phase).toBe('dang-di');
  return s as Going;
};
const at = (min: number, done: string[] = [], p = plan, c = ctx, leftAt?: number) =>
  going(todayState(p, { date: '2027-01-16', min }, done, c, leftAt));

describe('todayState: which phase', () => {
  const on = (date: string, p = plan) => todayState(p, { date, min: 600 }, [], ctx);

  it('asks for a date, counts down, and says when the trip is over', () => {
    expect(on('2027-01-16', planOf({ '1-sang': ['a'] }))).toEqual({ phase: 'chua-chon-ngay' });
    expect(on('2027-01-13')).toEqual({ phase: 'chua-toi', daysLeft: 3 });
    expect(on('2027-01-18')).toEqual({ phase: 'da-xong' });
    expect(going(on('2027-01-17')).day).toBe(2);
  });

  it('keeps counting the previous day after midnight only when that day runs late', () => {
    const late = planOf({ '1-toi': ['x'] }, 2, { startDate: '2027-01-16' }); // về tới lúc 24:10
    const night = going(todayState(late, { date: '2027-01-17', min: 30 }, [], ctx));
    expect([night.day, night.currentIndex]).toEqual([1, 0]);
    expect(going(todayState(plan, { date: '2027-01-17', min: 30 }, [], ctx)).day).toBe(2);
    expect(going(todayState(late, { date: '2027-01-17', min: 200 }, [], ctx)).day).toBe(2);
    const last = planOf({ '2-toi': ['x'] }, 2, { startDate: '2027-01-16' });
    expect(going(todayState(last, { date: '2027-01-18', min: 30 }, [], ctx)).day).toBe(2);
  });
});

describe('todayState: on the road', () => {
  it('before leaving: the first stop is next and nothing is late', () => {
    const s = at(420);
    expect([s.currentIndex, s.nextIndex, s.leaveByMin, s.arriveMin, s.lateMin, s.homeMin]).toEqual([null, 0, 450, 470, 0, 910]);
    expect(s.stops).toEqual([
      { id: 'a', slot: '1-sang', startMin: 470, leaveMin: 530, driveMin: 20, done: false, projectedStartMin: 470 },
      { id: 'b', slot: '1-sang', startMin: 550, leaveMin: 610, driveMin: 20, done: false, projectedStartMin: 550 },
      { id: 'm', slot: '1-trua', startMin: 680, leaveMin: 740, driveMin: 20, done: false, projectedStartMin: 680 },
      { id: 'c', slot: '1-chieu', startMin: 830, leaveMin: 890, driveMin: 20, done: false, projectedStartMin: 830 },
    ]);
  });

  it('at a stop: says when to leave for the next one', () => {
    const s = at(500);
    expect([s.currentIndex, s.nextIndex, s.leaveByMin, s.lateMin]).toEqual([0, 1, 530, 0]);
  });

  it('a little late: says how late, offers nothing to drop', () => {
    const s = at(550); // phải đi lúc 8:50, giờ 9:10
    expect([s.lateMin, s.arriveMin, s.dropToCatchUp]).toEqual([20, 570, undefined]);
  });

  it('half an hour late: offers the stop whose removal gets back on time', () => {
    const s = at(570);
    expect([s.lateMin, s.stops[1].projectedStartMin, s.stops[2].projectedStartMin]).toEqual([40, 590, 680]);
    expect([s.dropToCatchUp, s.dropGainMin]).toEqual(['b', 40]);
  });

  it('never offers a liked stop or a meal', () => {
    expect(at(570, [], plan, { ...ctx, liked: new Set(['b']) }).dropToCatchUp).toBeUndefined();
  });

  it('after marking a stop done, plans from now; with the departure time, knows when we arrive', () => {
    const s = at(540, ['a', 'zzz']);
    expect([s.currentIndex, s.nextIndex, s.stops[0].done, s.stops[1].projectedStartMin, s.lateMin]).toEqual([null, 1, true, 560, 10]);
    const left = at(575, ['a'], plan, ctx, 540); // đi lúc 9:00, tới 9:20
    expect([left.currentIndex, left.nextIndex, left.stops[1].projectedStartMin]).toEqual([1, 2, 560]);
  });

  it('tells whether the next place is open when we get there', () => {
    const shut = { ...ctx, places: [...places.filter((p) => p.id !== 'b'), mk('b', { open: [{ from: '07:00', to: '09:00' }] })] };
    expect(at(500, [], plan, shut).nextOpen).toEqual({ state: 'dong', closedAllDay: false });
    expect(at(500).nextOpen).toEqual({ state: 'khong-ro' });
  });

  it('handles a custom item, which has no drive', () => {
    const p = addCustom(plan, '1-chieu', { title: 'Trả phòng', durationMin: 30 });
    const s = at(860, ['a', 'b', 'm'], p);
    expect([s.currentIndex, s.nextIndex, s.arriveMin, s.nextOpen]).toEqual([3, 4, 890, null]);
  });

  it('at the end of the day: no next stop, the way home and tomorrow', () => {
    const p = planOf({ ...plan.slots, '2-sang': ['x'] }, 2, { startDate: '2027-01-16', dayStart: { 2: 420 } });
    const s = at(895, ['a', 'b', 'm', 'c'], p);
    expect([s.nextIndex, s.currentIndex, s.leaveByMin, s.homeMin]).toEqual([null, null, null, 910]);
    expect(s.tomorrow).toEqual({ day: 2, leaveMin: 420, firstId: 'x' });
    const empty = going(todayState(p, { date: '2027-01-17', min: 600 }, [], { ...ctx, places: [] }));
    expect(empty.tomorrow).toBeUndefined();
  });

  it('does not touch its input', () => {
    const copy = structuredClone(plan);
    at(570, ['a']);
    expect(plan).toEqual(copy);
  });
});
