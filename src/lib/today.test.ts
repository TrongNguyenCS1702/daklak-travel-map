import { describe, expect, it } from 'vitest';
import { addCustom } from './itinerary';
import { arrived, cancelTrip, departFor, markDone, notYet, previewState, readTodayLog, todayNow, undoDone, type TodayLog, type TodayState } from './today';
import type { PlanContext } from './daySummary';
import { driveOf, mk, planOf, todayState } from './planFixtures';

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

  it('offers a drop only from 45 minutes late', () => {
    expect(at(570, [], plan, ctx, { at: 'a' }).dropToCatchUp).toBeUndefined(); // trễ 40
    const s = at(575, [], plan, ctx, { at: 'a' });
    expect([s.lateMin, s.stops[1].projectedStartMin, s.stops[2].projectedStartMin]).toEqual([45, 595, 675]);
    expect([s.dropToCatchUp, s.dropGainMin, s.rescues]).toEqual(['b', 45, 'm']);
  });

  it('never offers to drop the place I am driving to, unless it will be shut', () => {
    const road = { to: 'b', leftAt: 575 }; // trễ hơn 45 phút, đang lái tới b
    expect(at(580, ['a'], plan, ctx, road).dropToCatchUp).toBeUndefined();
  });

  it('a later place about to shut is reason enough, and the drop must save it', () => {
    const list = [...places, mk('d', { durationMin: 90 })];
    const p = planOf({ '1-sang': ['a', 'b', 'd', 'c'] }, 2, { startDate: '2027-01-16' });
    // c theo lịch 12:20, đóng 13:00: trễ 30 phút vẫn còn kịp, trễ 40 thì tới lúc đã đóng.
    const c = { ...ctx, places: list.map((x) => (x.id === 'c' ? { ...x, open: [{ from: '07:00', to: '13:00' }] } : x)) };
    expect(at(560, [], p, c, { at: 'a' }).dropToCatchUp).toBeUndefined();
    const s = at(570, [], p, c, { at: 'a' });
    expect([s.dropToCatchUp !== undefined, s.rescues, s.savesFromClosing, s.closesAt]).toEqual([true, 'c', true, 780]);
  });

  it('drops an optional place before a recommended one', () => {
    const list = [mk('a'), mk('b', { tier: 'goi-y' }), mk('d'), mk('e')];
    const p = planOf({ '1-sang': ['a', 'b', 'd', 'e'] }, 2, { startDate: '2027-01-16' });
    const s = at(600, [], p, { ...ctx, places: list }, { at: 'a' }); // trễ 70
    expect([s.dropToCatchUp, s.rescues]).toEqual(['d', 'e']);
  });

  it('never offers a liked stop or a meal', () => {
    expect(at(575, [], plan, { ...ctx, liked: new Set(['b']) }, { at: 'a' }).dropToCatchUp).toBeUndefined();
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

describe('vòng sửa 2', () => {
  const day = '2027-01-16';

  it('says nothing about arriving late when the arrival was only inferred', () => {
    const list = { ...ctx, places: [mk('a', { durationMin: 90 }), mk('b')] };
    // Đi lúc 8:00, tới 8:20: a theo lịch 7:50 nên trễ 30.
    const tight = planOf({ '1-sang': ['a', 'b'] }, 2, { startDate: day });
    const told = at(510, [], tight, list, { at: 'a', leftAt: 480 });
    expect(told.shortStay).toBeDefined();
    const guessed = at(530, [], tight, list, { to: 'a', leftAt: 480 });
    expect([guessed.inferred, guessed.shortStay]).toEqual([true, undefined]);
  });

  it('"Chưa đi" keeps when I reached the stop I am back at', () => {
    const log = { date: day, done: [], at: 'a', leftAt: 480 };
    const gone = departFor(log, at(520, [], plan, ctx, { at: 'a', leftAt: 480 }), 520);
    expect(gone).toEqual({ date: day, done: ['a'], from: 'a', was: 480, to: 'b', leftAt: 520 });
    expect(readTodayLog(gone, day)).toEqual(gone);
    expect(cancelTrip(gone)).toEqual(log);
    expect(undoDone(gone, 'a')).toEqual(log);
  });

  describe('a stop already done that now sits last', () => {
    const p = planOf({ '1-sang': ['a', 'b'], '1-trua': ['m'], '1-chieu': ['c'] }, 2, { startDate: day });
    const ids = (s: Going) => [s.nextIndex === null ? null : s.stops[s.nextIndex].id, s.missed.map((i) => s.stops[i].id)];

    it('does not turn the stops still ahead into missed ones', () => {
      expect(ids(at(540, ['c'], p))).toEqual(['b', ['a']]);
      expect(ids(at(420, ['c'], p))).toEqual(['a', []]);
    });

    it('a stop is missed only once its whole visit time is over, until then it is late', () => {
      // a theo lịch 7:50–8:50.
      const s = at(529, ['c'], p);
      expect([ids(s), s.lateMin]).toEqual([['a', []], 79]);
      expect(ids(at(530, ['c'], p))).toEqual(['b', ['a']]);
    });

    it('still calls missed what is behind the place I am at or heading to', () => {
      expect(ids(at(420, ['c'], p, ctx, { to: 'b', leftAt: 420 }))).toEqual(['b', ['a']]);
    });
  });
});

describe('the next place opens after I would get there', () => {
  // b theo lịch 9:10, mở 10:02; lái 20 phút nên rời lúc 9:40 (tròn xuống từ 9:42).
  const list = places.map((p) => (p.id === 'b' ? { ...p, open: [{ from: '10:02', to: '17:00' }] } : p));
  const later = { ...ctx, places: list };
  const see = (min: number, more: Progress = { at: 'a' }) => at(min, [], plan, later, more);

  it('leaves later: one leave time, on time, and everything after moves with it', () => {
    const s = see(500);
    expect([s.leaveByMin, s.lateMin, s.arriveMin, s.opensAt]).toEqual([580, 0, 602, 602]);
    expect(s.nextOpen).toMatchObject({ state: 'mo' });
    expect([s.stops[1].projectedStartMin, s.stops[2].projectedStartMin]).toEqual([602, 682]);
  });

  it('counts lateness from the new leave time', () => {
    expect(see(595).lateMin).toBe(13);
  });

  it('keeps the way home right when the last stop is the one that waits', () => {
    const p = planOf({ '1-sang': ['a', 'b'] }, 2, { startDate: '2027-01-16' });
    expect(at(500, [], p, later, { at: 'a' }).homeMin).toBe(682);
  });

  it('still reports a later place that the wait shuts', () => {
    const shut = { ...ctx, places: list.map((p) => (p.id === 'c' ? { ...p, open: [{ from: '07:00', to: '13:00' }] } : p)) };
    const long = { ...shut, places: [...shut.places.filter((p) => p.id !== 'b'), mk('b', { durationMin: 180, open: [{ from: '10:02', to: '17:00' }] })] };
    const p = planOf({ '1-sang': ['a', 'b', 'c'] }, 2, { startDate: '2027-01-16' });
    const s = at(500, [], p, long, { at: 'a' });
    expect([s.rescues, s.savesFromClosing]).toEqual(['c', true]);
  });

  it('arriving at the new time is not late for what follows: the wait moves the rest along', () => {
    // b 10:02–11:02 đẩy quán trưa từ 11:00 sang 11:22.
    const s = see(602, { at: 'b', leftAt: 582 });
    expect([s.leaveByMin, s.lateMin, s.stops[2].startMin, s.stops[2].projectedStartMin]).toEqual([662, 0, 682, 682]);
  });

  it('judges opening at the time the screen shows, not at an earlier one', () => {
    // Đã xong a lúc 8:00: đi ngay thì 8:20 tới, nhưng màn hình ghi giờ theo lịch 9:10; b mở 9:00.
    const open9 = { ...ctx, places: places.map((p) => (p.id === 'b' ? { ...p, open: [{ from: '09:00', to: '17:00' }] } : p)) };
    expect(at(480, ['a'], plan, open9).nextOpen).toMatchObject({ state: 'mo' });
  });

  it('on the road it stays as before: arriving before it opens', () => {
    const s = at(500, ['a'], plan, later, { to: 'b', leftAt: 500 });
    expect([s.onRoadEta, s.opensAt, s.nextOpen]).toMatchObject([520, undefined, { state: 'dong', opensAt: 602 }]);
  });
});

describe('bốn chỗ nhỏ sau soát lại', () => {
  const start = { startDate: '2027-01-16', dayStart: { 1: 420 } };
  // x mở 8:30 nên tour 9:00 phía sau không kịp.
  const list = [mk('x', { open: [{ from: '08:30', to: '17:00' }] }), mk('t', { startsAt: '09:00' })];
  const tourCtx = { ...ctx, places: list };
  const tourPlan = planOf({ '1-sang': ['x', 't'] }, 2, start);

  it('waiting for an opening hour never moves a tour, and says it will be missed', () => {
    const s = at(420, [], tourPlan, tourCtx);
    expect(s.stops[1].startMin).toBe(540);
    expect(s.stops[1].projectedStartMin).toBe(590);
    expect(s.tourMissed).toEqual({ id: 't', at: 540 });
    expect([s.dropToCatchUp, s.rescues, s.savesFromClosing, s.closesAt]).toEqual(['x', 't', true, 540]);
  });

  it('says nothing about a tour that is still reachable', () => {
    expect(at(420, [], planOf({ '1-sang': ['t'] }, 2, start), tourCtx).tourMissed).toBeUndefined();
  });

  it('tells tomorrow\'s leave time the same way as today\'s', () => {
    const c = { ...ctx, places: [mk('a'), mk('y', { open: [{ from: '08:03', to: '17:00' }] })] };
    const p = planOf({ '1-sang': ['a'], '2-sang': ['y'] }, 2, { startDate: '2027-01-16' });
    expect(at(500, [], p, c, { at: 'a' }).tomorrow?.leaveMin).toBe(460);
  });

  it('keeps no arrival time for a stop it only assumed I reached', () => {
    const state = going(todayState(plan, { date: '2027-01-16', min: 520 }, { done: [], to: 'a', leftAt: 450 }, ctx));
    expect(state.inferred).toBe(true);
    expect(departFor({ date: '2027-01-16', done: [], to: 'a', leftAt: 450 }, state, 520).was).toBeUndefined();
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

describe('at a stop, the time to leave is what counts', () => {
  // Như ngày đi thử: rời 7:30, A 8:25–9:55 (lái 55), quán trưa 11:00, giờ nên rời A là 10:05.
  const walk = planOf({ '1-sang': ['a'], '1-trua': ['m'], '1-chieu': ['c'] }, 2, { startDate: '2027-01-16' });
  const far: PlanContext = { places: [mk('a', { durationMin: 90 }), mk('m', { category: 'an-uong' }), mk('c')], drive: driveOf({}, 55) };
  const see = (min: number, more: Progress) => at(min, [], walk, far, more);

  it('9:20, taken to be there since 8:55: not late, and nothing claimed about arriving late', () => {
    const s = see(560, { to: 'a', leftAt: 480 });
    expect([s.currentIndex, s.leaveByMin, s.lateMin, s.stops[1].projectedStartMin]).toEqual([0, 605, 0, 660]);
    expect(s.shortStay).toBeUndefined();
  });

  it('9:30 "Đã tới": still not late, though a full stay would be', () => {
    const s = see(570, { at: 'a', leftAt: 515 });
    expect([s.lateMin, s.arriveMin]).toEqual([0, 660]);
    expect(s.shortStay).toEqual({ lateBy: 65, left: 35, stayMin: 90, fullArrive: 715 });
  });

  it.each([
    [605, 0, 660],
    [610, 5, 665],
    [620, 15, 675],
  ])('at %i, late by now minus the time to leave', (min, late, arrive) => {
    const s = see(min, { at: 'a', leftAt: 515 });
    expect([s.lateMin, s.arriveMin, s.stops[1].projectedStartMin, s.shortStay]).toEqual([late, arrive, arrive, undefined]);
  });

  it('under 15 minutes left to stay: offers what a full stay would need dropped', () => {
    // Chiều: b 13:30, giờ nên rời a là 12:35; tới a lúc 12:25, còn 10 phút.
    const p = planOf({ '1-sang': ['a'], '1-chieu': ['b', 'c'] }, 2, { startDate: '2027-01-16' });
    const places3 = { ...far, places: [mk('a', { durationMin: 90 }), mk('b'), mk('c')] };
    const s = at(750, [], p, places3, { at: 'a', leftAt: 690 });
    expect(s.shortStay).toMatchObject({ left: 5, fullArrive: 890, drop: { dropToCatchUp: 'b', rescues: 'c' } });
  });

  it('a short visit that only loses a little says nothing', () => {
    expect(see(520, { at: 'a', leftAt: 460 }).shortStay).toBeUndefined();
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

  it('only before going anywhere does an early press record nothing', () => {
    expect(press(empty, 390)).toBe(empty);
    // Đang ở a, giờ nên đi 8:50: chơi xong sớm rồi đi là chuyện thường.
    expect(press({ ...empty, at: 'a' }, 480)).toEqual({ date: day, done: ['a'], from: 'a', to: 'b', leftAt: 480 });
    // Đã xong a bằng ô tròn thì cũng là đã đi rồi.
    expect(press({ ...empty, done: ['a'] }, 480)).toEqual({ date: day, done: ['a'], to: 'b', leftAt: 480 });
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
    const after = going(todayState(edited, { date: day, min: 610 }, { done: ['a', 'b'] }, places2));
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
