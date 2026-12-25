import { describe, expect, it } from 'vitest';
import { addCustom } from './itinerary';
import { arrived, departFor, markDone, previewState, readTodayLog, todayNow, todayState, unmarkDone, type TodayState } from './today';
import type { PlanContext } from './daySummary';
import { driveOf, mk, planOf } from './planFixtures';

// Mọi chặng 20 phút, xuất phát 7:30: a 7:50–8:50, b 9:10–10:10, m 11:00–12:00, c 13:30–14:30, về 14:50.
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
    expect(going(todayState(late, { date: '2027-01-17', min: 250 }, [], ctx)).day).toBe(2);
    const last = planOf({ '2-toi': ['x'] }, 2, { startDate: '2027-01-16' });
    expect(going(todayState(last, { date: '2027-01-18', min: 30 }, [], ctx)).day).toBe(2);
  });
});

describe('the saved log', () => {
  const today = '2027-01-16';
  const empty = { date: today, done: [] };

  it('reads what was saved today and discards anything else', () => {
    const saved = { date: today, done: ['a'], leftAt: 540 };
    expect(readTodayLog(JSON.stringify(saved), today)).toEqual(saved);
    expect(readTodayLog(saved, today)).toEqual(saved);
    expect(readTodayLog(saved, '2027-01-17')).toEqual({ date: '2027-01-17', done: [] });
    for (const bad of [null, '{', 7, { date: today }, { date: today, done: 'a' }]) expect(readTodayLog(bad, today)).toEqual(empty);
    expect(readTodayLog({ date: today, done: ['a', 3, 'a'], leftAt: 'x' }, today)).toEqual({ date: today, done: ['a'] });
  });

  it('marks and unmarks a stop without touching the old log', () => {
    const one = markDone(empty, 'a', 540);
    expect([one, empty.done]).toEqual([{ date: today, done: ['a'], leftAt: 540 }, []]);
    expect(markDone(one, 'a', 600)).toEqual({ date: today, done: ['a'], leftAt: 600 });
    expect(markDone(one, 'b', 600)).toEqual({ date: today, done: ['a', 'b'], leftAt: 600 });
    expect(unmarkDone(one, 'a')).toEqual({ date: today, done: [] });
    expect(unmarkDone(one, 'zzz')).toBe(one);
  });
});

describe('todayState: on the road', () => {
  it('before leaving: the first stop is next and nothing is late', () => {
    const s = at(420);
    expect([s.currentIndex, s.nextIndex, s.leaveByMin, s.arriveMin, s.lateMin, s.homeMin]).toEqual([null, 0, 450, 470, 0, 890]);
    expect(s.stops).toEqual([
      { id: 'a', slot: '1-sang', startMin: 470, leaveMin: 530, driveMin: 20, done: false, projectedStartMin: 470 },
      { id: 'b', slot: '1-sang', startMin: 550, leaveMin: 610, driveMin: 20, done: false, projectedStartMin: 550 },
      { id: 'm', slot: '1-trua', startMin: 660, leaveMin: 720, driveMin: 20, done: false, projectedStartMin: 660 },
      { id: 'c', slot: '1-chieu', startMin: 810, leaveMin: 870, driveMin: 20, done: false, projectedStartMin: 810 },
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
    expect([s.lateMin, s.stops[1].projectedStartMin, s.stops[2].projectedStartMin]).toEqual([40, 590, 670]);
    expect([s.dropToCatchUp, s.dropGainMin, s.rescues]).toEqual(['b', 40, 'm']);
  });

  it('never offers a liked stop or a meal', () => {
    expect(at(570, [], plan, { ...ctx, liked: new Set(['b']) }).dropToCatchUp).toBeUndefined();
  });

  it('when only a later drop helps, names the stop it saves', () => {
    // Trễ 60 ở b; b là điểm thả tim, bỏ nó không được. Bỏ d (sau b) thì e kịp giờ.
    const list = [...places, mk('d', { durationMin: 100 }), mk('e')];
    const p = planOf({ '1-sang': ['a', 'b', 'd', 'e'] }, 2, { startDate: '2027-01-16' });
    const s = at(590, [], p, { ...ctx, places: list, liked: new Set(['b']) });
    expect([s.lateMin, s.dropToCatchUp, s.rescues, s.dropGainMin]).toEqual([60, 'd', 'e', 60]);
  });

  it('after marking a stop done, plans from now; with the departure time, knows when we arrive', () => {
    const s = at(540, ['a', 'zzz']);
    expect([s.currentIndex, s.nextIndex, s.stops[0].done, s.stops[1].projectedStartMin, s.lateMin]).toEqual([null, 1, true, 560, 10]);
    const left = at(575, ['a'], plan, ctx, 540); // đi lúc 9:00, tới 9:20
    expect([left.currentIndex, left.nextIndex, left.stops[1].projectedStartMin]).toEqual([1, 2, 560]);
  });

  it('without the departure time, a stop marked done never makes us look already at the next one', () => {
    const s = at(600, ['a']); // b theo lịch 9:10, giờ 10:00: lái 20 tới 10:20
    expect([s.currentIndex, s.nextIndex, s.lateMin]).toEqual([null, 1, 70]);
  });

  it('tells whether the next place is open when we get there', () => {
    const shut = { ...ctx, places: [...places.filter((p) => p.id !== 'b'), mk('b', { open: [{ from: '07:00', to: '09:00' }] })] };
    expect(at(500, [], plan, shut).nextOpen).toEqual({ state: 'dong', closedAllDay: false });
    expect(at(500).nextOpen).toEqual({ state: 'khong-ro' });
  });

  it('handles a custom item, which has no drive', () => {
    const p = addCustom(plan, '1-chieu', { title: 'Trả phòng', durationMin: 30 });
    const s = at(840, ['a', 'b', 'm'], p, ctx, 720); // đang ở c, 13:30–14:30, việc riêng ngay sau
    expect([s.currentIndex, s.nextIndex, s.arriveMin, s.nextOpen]).toEqual([3, 4, 870, null]);
  });

  it('at the end of the day: no next stop, the way home and tomorrow', () => {
    const p = planOf({ ...plan.slots, '2-sang': ['x'] }, 2, { startDate: '2027-01-16', dayStart: { 2: 420 } });
    const s = at(875, ['a', 'b', 'm', 'c'], p);
    expect([s.nextIndex, s.currentIndex, s.leaveByMin, s.homeMin]).toEqual([null, null, null, 890]);
    expect(s.tomorrow).toEqual({ day: 2, leaveMin: 420, firstId: 'x' });
    const empty = going(todayState(p, { date: '2027-01-17', min: 600 }, [], { ...ctx, places: [] }));
    expect(empty.tomorrow).toBeUndefined();
  });

  it('keeps the slot hour as the start, with the drive before it', () => {
    const s = at(730, ['a', 'b', 'm']);
    // Ăn xong 12:00, chiều bắt đầu 13:30: rời muộn nhất 13:10.
    expect([s.nextIndex, s.leaveByMin, s.arriveMin, s.lateMin]).toEqual([3, 790, 810, 0]);
  });

  it('does not touch its input', () => {
    const copy = structuredClone(plan);
    at(570, ['a']);
    expect(plan).toEqual(copy);
  });
});

describe('after midnight', () => {
  // Ngày 1 kéo tới hơn 23:00: a 21:40, b sau đó, mỗi chặng 20 phút.
  const late = planOf({ '1-toi': ['x', 'a', 'b'] }, 2, { startDate: '2027-01-16' });
  const prev = '2027-01-16';
  const night = (min: number, raw: unknown) => todayNow(late, { date: '2027-01-17', min }, raw, ctx);

  it('a stop marked done at 0:10 does not put me at the next one already', () => {
    const log = markDone({ date: prev, done: ['x'] }, 'a', 10);
    const s = going(todayState(late, { date: '2027-01-17', min: 10 }, log.done, ctx, log.leftAt));
    expect([s.day, s.currentIndex, s.nextIndex, s.nowMin, s.onRoadEta]).toEqual([1, null, 2, 1450, 1470]);
  });

  it('keeps the previous day until 4:00 while its last stop is not done, and reads that day of the log', () => {
    const saved = JSON.stringify({ date: prev, done: ['x'], leftAt: 1430 });
    const a = night(239, saved);
    expect([going(a.state).day, a.log.date, a.log.done]).toEqual([1, prev, ['x']]);
    expect([going(night(240, saved).state).day, night(240, saved).log.date]).toEqual([2, '2027-01-17']);
  });

  it('an ordinary day that was started and not finished stays too, an untouched one does not', () => {
    const at30 = (raw: unknown) => going(todayNow(plan, { date: '2027-01-17', min: 30 }, raw, ctx).state).day;
    expect(at30({ date: prev, done: ['a'], leftAt: 1400 })).toBe(1);
    expect(at30(null)).toBe(2);
    expect(at30({ date: prev, done: ['a', 'b', 'm', 'c'] })).toBe(2);
  });

  it('moves on once the last stop is done or the new day has its own log', () => {
    expect(going(night(30, { date: prev, done: ['x', 'a', 'b'] }).state).day).toBe(2);
    expect(going(night(30, { date: '2027-01-17', done: [] }).state).day).toBe(2);
  });

  it('hands back an empty log of today outside the night window', () => {
    const r = todayNow(plan, { date: '2027-01-16', min: 600 }, '{', ctx);
    expect(r.log).toEqual({ date: '2027-01-16', done: [] });
  });
});

describe('leaving and arriving', () => {
  const day = '2027-01-16';
  const empty = { date: day, done: [] };
  const view = (min: number, log: { done: string[]; leftAt?: number }) => at(min, log.done, plan, ctx, log.leftAt);

  it('pressing directions at a stop marks it done and puts me on the road until the drive is over', () => {
    const log = departFor(empty, view(500, empty), 500);
    expect(log).toEqual({ date: day, done: ['a'], leftAt: 500 });
    const road = view(505, log);
    expect([road.currentIndex, road.nextIndex, road.onRoadEta]).toEqual([null, 1, 520]);
    expect(view(520, log).currentIndex).toBe(1);
    expect(view(520, log).onRoadEta).toBeNull();
    // Bấm lại khi đang trên đường: không dời giờ rời.
    expect(departFor(log, road, 505)).toBe(log);
  });

  it('records leaving for the first stop only near the time to go', () => {
    expect(departFor(empty, view(300, empty), 300)).toBe(empty);
    const log = departFor(empty, view(460, empty), 460);
    expect(log).toEqual({ ...empty, leftAt: 460 });
    expect([view(470, log).currentIndex, view(470, log).onRoadEta]).toEqual([null, 480]);
    expect(view(480, log).currentIndex).toBe(0);
    expect(view(480, log).stops[0].projectedStartMin).toBe(480);
  });

  it('"Đã tới" on the road makes the stop I am heading to the one I am at', () => {
    const log = arrived({ date: day, done: ['a'], leftAt: 500 }, 505, 20);
    expect(view(505, log).currentIndex).toBe(1);
  });

  it('previews a day at its departure time, with or without a date', () => {
    const s = previewState(planOf({ '1-sang': ['a', 'b'] }), 1, ctx);
    expect([s.day, s.currentIndex, s.nextIndex, s.leaveByMin, s.nowMin, s.lateMin]).toEqual([1, null, 0, 450, 450, 0]);
  });
});
