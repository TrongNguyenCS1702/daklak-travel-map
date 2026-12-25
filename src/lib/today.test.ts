import { describe, expect, it } from 'vitest';
import { addCustom } from './itinerary';
import { arrived, cancelTrip, departFor, markDone, notYet, previewState, readTodayLog, todayNow, todayState, undoDone, type TodayLog, type TodayState } from './today';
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
type Progress = Omit<TodayLog, 'date' | 'done'>;
const at = (min: number, done: string[] = [], p = plan, c = ctx, more: Progress = {}) =>
  going(todayState(p, { date: '2027-01-16', min }, { done, ...more }, c));

describe('todayState: which phase', () => {
  const on = (date: string, p = plan) => todayState(p, { date, min: 600 }, { done: [] }, ctx);

  it('asks for a date, counts down, and says when the trip is over', () => {
    expect(on('2027-01-16', planOf({ '1-sang': ['a'] }))).toEqual({ phase: 'chua-chon-ngay' });
    expect(on('2027-01-13')).toEqual({ phase: 'chua-toi', daysLeft: 3 });
    expect(on('2027-01-18')).toEqual({ phase: 'da-xong' });
    expect(going(on('2027-01-17')).day).toBe(2);
  });

  it('keeps counting the previous day after midnight only when that day runs late', () => {
    const late = planOf({ '1-toi': ['x'] }, 2, { startDate: '2027-01-16' }); // về tới lúc 24:10
    const night = going(todayState(late, { date: '2027-01-17', min: 30 }, { done: [] }, ctx));
    expect([night.day, night.currentIndex, night.nextIndex]).toEqual([1, null, 0]);
    expect(going(todayState(plan, { date: '2027-01-17', min: 30 }, { done: [] }, ctx)).day).toBe(2);
    expect(going(todayState(late, { date: '2027-01-17', min: 250 }, { done: [] }, ctx)).day).toBe(2);
    const last = planOf({ '2-toi': ['x'] }, 2, { startDate: '2027-01-16' });
    expect(going(todayState(last, { date: '2027-01-18', min: 30 }, { done: [] }, ctx)).day).toBe(2);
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

  it('keeps where I am and where I am heading', () => {
    const saved = { date: today, done: ['a'], leftAt: 540, to: 'b', from: 'a' };
    expect(readTodayLog(saved, today)).toEqual(saved);
    expect(readTodayLog({ date: today, done: [], at: 'b' }, today)).toEqual({ date: today, done: [], at: 'b' });
    expect(readTodayLog({ date: today, done: [], to: 3, at: null, from: [] }, today)).toEqual(empty);
  });

  it('marking a stop done forgets where I was, and undoing puts me back there', () => {
    const one = markDone({ ...empty, at: 'a' }, 'a', 540);
    expect([one, empty.done]).toEqual([{ date: today, done: ['a'], leftAt: 540 }, []]);
    expect(markDone(one, 'b', 600)).toEqual({ date: today, done: ['a', 'b'], leftAt: 600 });
    expect(undoDone(one, 'a')).toEqual({ date: today, done: [], at: 'a' });
    expect(undoDone({ date: today, done: ['a'], to: 'b', from: 'a', leftAt: 540 }, 'a')).toEqual({ date: today, done: [], at: 'a' });
  });

  it('"Chưa đi" drops the drive and gives back the stop that press had marked', () => {
    expect(cancelTrip({ date: today, done: ['a'], to: 'b', from: 'a', leftAt: 540 })).toEqual({ date: today, done: [], at: 'a' });
    expect(cancelTrip({ date: today, done: ['a'], to: 'b', leftAt: 540 })).toEqual({ date: today, done: ['a'] });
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
    const s = at(500, [], plan, ctx, { at: 'a' });
    expect([s.currentIndex, s.nextIndex, s.leaveByMin, s.lateMin]).toEqual([0, 1, 530, 0]);
  });

  it('a little late: says how late, offers nothing to drop', () => {
    const s = at(550, [], plan, ctx, { at: 'a' }); // phải đi lúc 8:50, giờ 9:10
    expect([s.lateMin, s.arriveMin, s.dropToCatchUp]).toEqual([20, 570, undefined]);
  });

  it('half an hour late: offers the stop whose removal gets back on time', () => {
    const s = at(570, [], plan, ctx, { at: 'a' });
    expect([s.lateMin, s.stops[1].projectedStartMin, s.stops[2].projectedStartMin]).toEqual([40, 590, 670]);
    expect([s.dropToCatchUp, s.dropGainMin, s.rescues]).toEqual(['b', 40, 'm']);
  });

  it('never offers a liked stop or a meal', () => {
    expect(at(570, [], plan, { ...ctx, liked: new Set(['b']) }, { at: 'a' }).dropToCatchUp).toBeUndefined();
  });

  it('when only a later drop helps, names the stop it saves', () => {
    // Trễ 60 ở b; b là điểm thả tim, bỏ nó không được. Bỏ d (sau b) thì e kịp giờ.
    const list = [...places, mk('d', { durationMin: 100 }), mk('e')];
    const p = planOf({ '1-sang': ['a', 'b', 'd', 'e'] }, 2, { startDate: '2027-01-16' });
    const s = at(590, [], p, { ...ctx, places: list, liked: new Set(['b']) }, { at: 'a' });
    expect([s.lateMin, s.dropToCatchUp, s.rescues, s.dropGainMin]).toEqual([60, 'd', 'e', 60]);
  });

  it('after marking a stop done, plans from now; with the departure time, knows when we arrive', () => {
    const s = at(540, ['a', 'zzz']);
    expect([s.currentIndex, s.nextIndex, s.stops[0].done, s.stops[1].projectedStartMin, s.lateMin]).toEqual([null, 1, true, 560, 10]);
    const left = at(575, ['a'], plan, ctx, { at: 'b', leftAt: 540 }); // đi lúc 9:00, tới 9:20
    expect([left.currentIndex, left.nextIndex, left.stops[1].projectedStartMin]).toEqual([1, 2, 560]);
  });

  it('without the departure time, a stop marked done never makes us look already at the next one', () => {
    const s = at(600, ['a']); // b theo lịch 9:10, giờ 10:00: lái 20 tới 10:20
    expect([s.currentIndex, s.nextIndex, s.lateMin]).toEqual([null, 1, 70]);
  });

  it('tells whether the next place is open when we get there', () => {
    const shut = { ...ctx, places: [...places.filter((p) => p.id !== 'b'), mk('b', { open: [{ from: '07:00', to: '09:00' }] })] };
    expect(at(500, [], plan, shut, { at: 'a' }).nextOpen).toEqual({ state: 'dong', closedAllDay: false });
    expect(at(500, [], plan, ctx, { at: 'a' }).nextOpen).toEqual({ state: 'khong-ro' });
  });

  it('handles a custom item, which has no drive', () => {
    const p = addCustom(plan, '1-chieu', { title: 'Trả phòng', durationMin: 30 });
    const s = at(840, ['a', 'b', 'm'], p, ctx, { at: 'c', leftAt: 720 }); // đang ở c, 13:30–14:30, việc riêng ngay sau
    expect([s.currentIndex, s.nextIndex, s.arriveMin, s.nextOpen]).toEqual([3, 4, 870, null]);
  });

  it('at the end of the day: no next stop, the way home and tomorrow', () => {
    const p = planOf({ ...plan.slots, '2-sang': ['x'] }, 2, { startDate: '2027-01-16', dayStart: { 2: 420 } });
    const s = at(875, ['a', 'b', 'm', 'c'], p);
    expect([s.nextIndex, s.currentIndex, s.leaveByMin, s.homeMin]).toEqual([null, null, null, 890]);
    expect(s.tomorrow).toEqual({ day: 2, leaveMin: 420, firstId: 'x' });
    const empty = going(todayState(p, { date: '2027-01-17', min: 600 }, { done: [] }, { ...ctx, places: [] }));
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

  it('directions pressed after midnight do not put me at the next one already', () => {
    const night20 = { date: '2027-01-17', min: 20 };
    const log = departFor({ date: prev, done: ['x'] }, going(todayState(late, night20, { done: ['x'], at: 'a' }, ctx)), 20);
    expect([log.to, log.leftAt]).toEqual(['b', 20]);
    const s = going(todayState(late, night20, log, ctx));
    expect([s.day, s.currentIndex, s.nextIndex, s.nowMin, s.onRoadEta]).toEqual([1, null, 2, 1460, 1480]);
    // Quá giờ dự kiến tới 20 phút: coi như đã tới.
    const later = going(todayState(late, { date: '2027-01-17', min: 60 }, log, ctx));
    expect([later.currentIndex, later.inferred]).toEqual([2, true]);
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
    // Đang trên đường hay đã tới mà chưa xong điểm nào cũng là đã đi.
    expect(at30({ date: prev, done: [], to: 'a', leftAt: 1400 })).toBe(1);
    expect(at30({ date: prev, done: [], at: 'a' })).toBe(1);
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

describe('where am I', () => {
  const day = '2027-01-16';
  const empty: TodayLog = { date: day, done: [] };
  const view = (min: number, log: TodayLog, p = plan) => going(todayState(p, { date: day, min }, log, ctx));
  const press = (log: TodayLog, min: number) => departFor(log, view(min, log), min);
  const ids = (s: Going) => [
    s.currentIndex === null ? null : s.stops[s.currentIndex].id,
    s.nextIndex === null ? null : s.stops[s.nextIndex].id,
  ];

  it('the clock alone never puts me anywhere: oversleeping keeps the first stop, late by real time', () => {
    const s = view(480, empty); // phải đi lúc 7:30, giờ 8:00
    expect([ids(s), s.lateMin, s.arriveMin, s.onRoadEta]).toEqual([[null, 'a'], 30, 500, null]);
    expect(ids(view(570, empty))).toEqual([null, 'a']);
    // Nhật ký cũ chỉ có giờ rời: không biết đi đâu thì không đoán.
    expect(ids(view(600, { ...empty, leftAt: 450 }))).toEqual([null, 'a']);
    expect(ids(view(600, { ...empty, done: ['a'], leftAt: 530 }))).toEqual([null, 'b']);
  });

  it('on the road until 20 minutes past the arrival time, then taken to be there', () => {
    const log = press(empty, 450);
    expect(log).toEqual({ ...empty, to: 'a', leftAt: 450 });
    for (const min of [455, 470, 489]) {
      const s = view(min, log);
      expect([ids(s), s.onRoadEta, s.inferred]).toEqual([[null, 'a'], 470, false]);
    }
    const s = view(490, log);
    expect([ids(s), s.onRoadEta, s.inferred]).toEqual([['a', 'b'], null, true]);
  });

  it('"Chưa tới" puts me back on the road, ten minutes out', () => {
    const log = notYet(press(empty, 450), 495, 20);
    const s = view(495, log);
    expect([ids(s), s.onRoadEta]).toEqual([[null, 'a'], 505]);
  });

  it('pressing at a stop marks it done and heads for the next one; pressing again changes nothing', () => {
    const log = press({ ...empty, at: 'a' }, 530);
    expect(log).toEqual({ date: day, done: ['a'], from: 'a', to: 'b', leftAt: 530 });
    expect(press(log, 535)).toBe(log);
    expect(press(log, 555)).toBe(log);
    expect(ids(view(560, log))).toEqual([null, 'b']);
  });

  it('pressing again on the way to the first stop restarts the clock', () => {
    const log = press(press(empty, 450), 480);
    expect(log).toEqual({ ...empty, to: 'a', leftAt: 480 });
  });

  it('a press more than 30 minutes before the time to go records nothing', () => {
    expect(press(empty, 390)).toBe(empty);
    const there = { ...empty, at: 'a' };
    expect(press(there, 499)).toBe(there); // giờ nên đi 8:50
    expect(press(there, 500).done).toEqual(['a']);
  });

  it('"Đã tới" makes the stop the one I am at, from the road or without having pressed', () => {
    const road = press({ ...empty, at: 'a' }, 530);
    expect(arrived(road, 'b', 545, 20)).toEqual({ date: day, done: ['a'], at: 'b', leftAt: 525 });
    expect(ids(view(545, arrived(road, 'b', 545, 20)))).toEqual(['b', 'm']);
    expect(view(480, arrived(empty, 'a', 480, 20)).stops[0].projectedStartMin).toBe(480);
  });

  it('editing the day does not move me; what I passed by is listed as missed', () => {
    const edited = planOf({ '1-sang': ['a', 'z', 'b'], '1-trua': ['m'], '1-chieu': ['c'] }, 2, { startDate: day });
    const places2 = { ...ctx, places: [...places, mk('z')] };
    const s = going(todayState(edited, { date: day, min: 570 }, { done: ['a'], at: 'b' }, places2));
    expect([ids(s), s.missed.map((i) => s.stops[i].id)]).toEqual([['b', 'm'], ['z']]);
    const after = going(todayState(edited, { date: day, min: 570 }, { done: ['a', 'b'] }, places2));
    expect([ids(after), after.missed.map((i) => after.stops[i].id)]).toEqual([[null, 'm'], ['z']]);
    const gone = view(570, { ...empty, done: ['a'], at: 'zz', to: 'yy', leftAt: 540 });
    expect([ids(gone), gone.onRoadEta]).toEqual([[null, 'b'], null]);
    const end = view(900, { ...empty, done: ['c'] });
    expect([ids(end), end.missed.length]).toEqual([[null, null], 3]);
  });

  it('previews a day at its departure time, with or without a date', () => {
    const s = previewState(planOf({ '1-sang': ['a', 'b'] }), 1, ctx);
    expect([s.day, s.currentIndex, s.nextIndex, s.leaveByMin, s.nowMin, s.lateMin]).toEqual([1, null, 0, 450, 450, 0]);
  });
});
