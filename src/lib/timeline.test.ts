import { describe, expect, it } from 'vitest';
import type { Place } from '../data/types';
import { addCustom, addToSlot, emptyPlan, setDayStart, type Plan } from './itinerary';
import { dayStops, fmtClock, slotLoad, slotTimeline, startNote } from './timeline';

const mk = (id: string, durationMin: number): Place => ({ id, durationMin }) as Place;
const places = [mk('a', 60), mk('b', 45), mk('c', 30)];
const minutes: Record<string, number> = { 'bmt>a': 20, 'a>b': 15, 'b>c': 10 };
const drive = (from: string, to: string) => minutes[`${from}>${to}`] ?? 99;
const fill = (plan: Plan, ...stops: [string, '1-sang' | '1-chieu' | '1-toi'][]) =>
  stops.reduce((p, [id, key]) => addToSlot(p, id, key), plan);

describe('slotTimeline', () => {
  it('adds driving and visit time over several legs', () => {
    const plan = fill(emptyPlan(2), ['a', '1-sang'], ['b', '1-sang']);
    expect(slotTimeline(plan, '1-sang', places, drive)).toEqual([
      { id: 'a', arriveMin: 470, startMin: 470, leaveMin: 530, driveMin: 20 },
      { id: 'b', arriveMin: 545, startMin: 545, leaveMin: 590, driveMin: 15 },
    ]);
  });

  it('starts each slot at its own hour, driving from the previous slot', () => {
    const plan = fill(emptyPlan(2), ['b', '1-sang'], ['c', '1-toi']);
    expect(slotTimeline(plan, '1-toi', places, drive)).toEqual([
      { id: 'c', arriveMin: 1080, startMin: 1080, leaveMin: 1110, driveMin: 10 },
    ]);
    const afternoon = fill(emptyPlan(2), ['a', '1-chieu']);
    expect(slotTimeline(afternoon, '1-chieu', places, drive)[0].arriveMin).toBe(810);
  });

  it('spends time on a custom item between two places without extra driving', () => {
    let plan = fill(emptyPlan(2), ['a', '1-sang']);
    plan = fill(addCustom(plan, '1-sang', { title: 'Nghỉ', durationMin: 30 }), ['b', '1-sang']);
    const line = slotTimeline(plan, '1-sang', places, drive);
    expect(line[1]).toMatchObject({ arriveMin: 530, leaveMin: 560, driveMin: 0 });
    expect(line[2]).toMatchObject({ arriveMin: 575, driveMin: 15 });
  });

  it('is empty for an empty slot', () => {
    expect(slotTimeline(emptyPlan(2), '1-sang', places, drive)).toEqual([]);
  });
});

describe('fmtClock', () => {
  it('formats minutes from midnight', () => {
    expect(fmtClock(450)).toBe('7:30');
    expect(fmtClock(1085)).toBe('18:05');
    expect(fmtClock(1450)).toBe('0:10');
  });
});

describe('dayStops', () => {
  it('numbers the places of one day in order, skipping custom items', () => {
    let plan = fill(emptyPlan(2), ['b', '1-toi'], ['a', '1-sang']);
    plan = addCustom(plan, '1-chieu', { title: 'Nghỉ', durationMin: 30 });
    plan = addToSlot(plan, 'c', '2-sang');
    expect(dayStops(plan, 1)).toEqual([{ id: 'a', order: 1 }, { id: 'b', order: 2 }]);
    expect(dayStops(plan, 2)).toEqual([{ id: 'c', order: 1 }]);
    expect(dayStops(plan, 3)).toEqual([]);
  });
});

describe('slotTimeline with a day start', () => {
  const plan = setDayStart(fill(emptyPlan(2), ['a', '1-sang'], ['b', '1-chieu'], ['c', '1-toi']), 1, 420);

  it('moves only the morning of that day', () => {
    expect(slotTimeline(plan, '1-sang', places, drive)[0].arriveMin).toBe(440);
    expect(slotTimeline(plan, '1-chieu', places, drive)[0].arriveMin).toBe(810);
    expect(slotTimeline(plan, '1-toi', places, drive)[0].arriveMin).toBe(1080);
    const day2 = addToSlot(plan, 'a', '2-sang');
    expect(slotTimeline(day2, '2-sang', places, drive)[0].arriveMin).toBe(470);
    // Đi sớm nửa tiếng thì sáng rộng thêm nửa tiếng: mốc hết buổi vẫn là 11:30.
    const free = (p: Plan) => { const l = slotLoad(p, '1-sang', places, drive); return l.capacityMin - l.usedMin; };
    expect(free(plan)).toBe(free({ ...plan, dayStart: undefined }) + 30);
  });

  it('starts the afternoon when a long morning ends', () => {
    const long = [mk('a', 400), ...places.slice(1)];
    // 7:00 + 20 + 400 = 14:00, rồi lái 15 phút.
    expect(slotTimeline(plan, '1-chieu', long, drive)[0].arriveMin).toBe(855);
  });
});

describe('evening after a long afternoon', () => {
  const places = [{ id: 'long', durationMin: 300 }, { id: 'eat', durationMin: 60 }] as never;
  it('starts when the afternoon ends instead of overlapping it', () => {
    const plan = { ...emptyPlan(2), slots: { '1-chieu': ['long'], '1-toi': ['eat'] } };
    const afternoon = slotTimeline(plan, '1-chieu', places, () => 0);
    expect(afternoon[0].leaveMin).toBe(1110);
    expect(slotTimeline(plan, '1-toi', places, () => 0)[0].arriveMin).toBe(1110);
  });
});

describe('slot hours are when the first stop starts, not when we set off', () => {
  const places = [mk('bridge', 100), mk('eat', 75), mk('next', 30)];
  const drive = () => 55;
  it('has dinner at 18:00 after leaving at 15:10, not an hour of driving later', () => {
    // 13:30 + 100 = 15:10; 15:10 + 55 = 16:05, sớm hơn 18:00.
    const plan = fill(emptyPlan(2), ['bridge', '1-chieu'], ['eat', '1-toi']);
    expect(slotTimeline(plan, '1-toi', places, drive)[0]).toEqual({ id: 'eat', arriveMin: 1080, startMin: 1080, leaveMin: 1155, driveMin: 55 });
  });
  it('arrives after the drive when that is later than the slot hour', () => {
    const late = fill(emptyPlan(2), ['bridge', '1-chieu'], ['eat', '1-toi']);
    const long = [mk('bridge', 250), ...places.slice(1)]; // 13:30 + 250 = 17:40
    expect(slotTimeline(late, '1-toi', long, drive)[0].arriveMin).toBe(1115);
  });
  it('drives on normally after the first stop, and after a custom item that opens a slot', () => {
    const two = fill(emptyPlan(2), ['eat', '1-toi'], ['next', '1-toi']);
    expect(slotTimeline(two, '1-toi', places, drive)[1].arriveMin).toBe(1080 + 75 + 55);
    const own = fill(addCustom(emptyPlan(2), '1-chieu', { title: 'Nghỉ', durationMin: 30 }), ['bridge', '1-chieu']);
    expect(slotTimeline(own, '1-chieu', places, drive).map((t) => t.arriveMin)).toEqual([810, 895]);
  });
});

describe('fixed start time', () => {
  const tour = { id: 't', durationMin: 180, startsAt: '08:00' } as Place;
  const all = [...places, tour];
  const toTour = () => 50;
  const morning = (start: number) => setDayStart(addToSlot(emptyPlan(2), 't', '1-sang'), 1, start);

  it('waits for the start, and the wait counts in the slot load', () => {
    const [t] = slotTimeline(morning(420), '1-sang', all, toTour);
    expect(t).toMatchObject({ arriveMin: 470, startMin: 480, leaveMin: 660 });
    expect(startNote(tour, '1-sang', t)).toEqual({ text: 'đến 7:50, chờ 10 phút', warn: false });
    // 50 đi + 10 chờ + 180 chơi + 50 về (cả ngày chỉ có buổi sáng).
    expect(slotLoad(morning(420), '1-sang', all, toTour).usedMin).toBe(290);
  });
  it('warns when arriving after the start', () => {
    const [t] = slotTimeline(morning(450), '1-sang', all, toTour);
    expect(t).toMatchObject({ arriveMin: 500, startMin: 500, leaveMin: 680 });
    expect(startNote(tour, '1-sang', t)).toEqual({ text: 'Tour bắt đầu 8:00, đến 8:20 là trễ', warn: true });
    expect(slotLoad(morning(450), '1-sang', all, toTour).usedMin).toBe(280);
  });
  it('says the tour runs in the morning when it sits in another slot', () => {
    const plan = addToSlot(emptyPlan(2), 't', '1-chieu');
    const [t] = slotTimeline(plan, '1-chieu', all, toTour);
    expect(t.startMin).toBe(t.arriveMin);
    expect(startNote(tour, '1-chieu', t)).toEqual({ text: 'Giờ ở đây chỉ tính cho tour sáng 8:00; muốn đi tour chiều thì hỏi khi đặt.', warn: true });
    expect(startNote(places[0], '1-chieu', t)).toBeNull();
  });
});
