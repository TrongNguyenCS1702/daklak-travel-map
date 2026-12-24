import { describe, expect, it } from 'vitest';
import type { Place } from '../data/types';
import { addCustom, addToSlot, emptyPlan, setDayStart, slotLoad, type Plan } from './itinerary';
import { dayStops, fmtClock, slotTimeline } from './timeline';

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
      { id: 'a', arriveMin: 470, leaveMin: 530, driveMin: 20 },
      { id: 'b', arriveMin: 545, leaveMin: 590, driveMin: 15 },
    ]);
  });

  it('starts each slot at its own hour, driving from the previous slot', () => {
    const plan = fill(emptyPlan(2), ['b', '1-sang'], ['c', '1-toi']);
    expect(slotTimeline(plan, '1-toi', places, drive)).toEqual([
      { id: 'c', arriveMin: 1090, leaveMin: 1120, driveMin: 10 },
    ]);
    const afternoon = fill(emptyPlan(2), ['a', '1-chieu']);
    expect(slotTimeline(afternoon, '1-chieu', places, drive)[0].arriveMin).toBe(830);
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
    expect(slotTimeline(plan, '1-chieu', places, drive)[0].arriveMin).toBe(825);
    expect(slotTimeline(plan, '1-toi', places, drive)[0].arriveMin).toBe(1090);
    const day2 = addToSlot(plan, 'a', '2-sang');
    expect(slotTimeline(day2, '2-sang', places, drive)[0].arriveMin).toBe(470);
    expect(slotLoad(plan, '1-sang', places, drive)).toEqual(slotLoad({ ...plan, dayStart: undefined }, '1-sang', places, drive));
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
