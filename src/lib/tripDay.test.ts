import { describe, expect, it } from 'vitest';
import { emptyPlan } from './itinerary';
import { tripDayOf, tripRange } from './tripDate';

const plan = { ...emptyPlan(2.5), startDate: '2027-01-15' };

describe('tripDayOf', () => {
  it('is the day of the trip for the local date, null outside it or without a date', () => {
    expect(tripDayOf(plan, new Date(2027, 0, 15, 0, 5))).toBe(1);
    expect(tripDayOf(plan, new Date(2027, 0, 17, 23, 0))).toBe(3);
    expect(tripDayOf(plan, new Date(2027, 0, 14))).toBeNull();
    expect(tripDayOf(plan, new Date(2027, 0, 18))).toBeNull();
    expect(tripDayOf(emptyPlan(2), new Date(2027, 0, 15))).toBeNull();
  });
  it('writes the range of dates', () => {
    expect(tripRange(plan)).toBe('15–17/1');
    expect(tripRange({ ...plan, startDate: '2027-01-31' })).toBe('31/1–2/2');
    expect(tripRange(emptyPlan(2))).toBeNull();
  });
});
