import { describe, expect, it } from 'vitest';
import { emptyPlan, type DayLength, type Plan } from './itinerary';
import { addDays, dayDate, dayLabel, daysBetween, parseDate, toISO, tripDays } from './tripDate';

const plan = (startDate?: string, days: DayLength = 2.5): Plan => ({ ...emptyPlan(days), startDate });

describe('tripDate', () => {
  it('reads YYYY-MM-DD as a local calendar date', () => {
    const d = parseDate('2027-01-16')!;
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2027, 0, 16, 0]);
    expect(toISO(d)).toBe('2027-01-16');
  });

  it('rejects dates that do not exist', () => {
    for (const bad of ['', '2027-02-30', '2027-1-6', 'abc', '0002-01-01']) expect(parseDate(bad)).toBeNull();
  });

  it('crosses month and year ends', () => {
    expect(toISO(addDays(parseDate('2026-12-31')!, 1))).toBe('2027-01-01');
    expect(daysBetween(parseDate('2026-12-25')!, parseDate('2027-01-16')!)).toBe(22);
  });

  it('labels each day of the trip', () => {
    expect(dayLabel(plan('2027-01-16'), 1)).toBe('Ngày 1, thứ Bảy 16/1');
    expect(dayLabel(plan('2027-01-16'), 2)).toBe('Ngày 2, Chủ nhật 17/1');
    expect(dayLabel(plan('2027-01-16'), 3)).toBe('Ngày 3, thứ Hai 18/1');
    expect(toISO(dayDate(plan('2027-01-31'), 2)!)).toBe('2027-02-01');
  });

  it('says only the day number without a date', () => {
    expect(dayLabel(plan(), 2)).toBe('Ngày 2');
    expect(dayDate(plan(), 1)).toBeNull();
  });

  it('counts the half day as a day', () => {
    expect(tripDays(plan(undefined, 2))).toEqual([1, 2]);
    expect(tripDays(plan(undefined, 2.5))).toEqual([1, 2, 3]);
    expect(tripDays(plan(undefined, 3))).toEqual([1, 2, 3]);
  });
});
