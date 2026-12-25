import { describe, expect, it } from 'vitest';
import { sunTimes } from './sun';

// Giá trị công bố của US Naval Observatory cho Buôn Ma Thuột (12.6676 B, 108.0381 Đ, UTC+7):
// https://aa.usno.navy.mil/api/rstt/oneday?date=2027-01-15&coords=12.6676,108.0381&tz=7  (xem 25/12/2026)
// 15/1/2027 mọc 06:13, lặn 17:41; 15/6/2027 mọc 05:22, lặn 18:14.
const BMT: [number, number] = [108.0381, 12.6676];
const near = (got: number, h: number, m: number) => expect(Math.abs(got - (h * 60 + m))).toBeLessThanOrEqual(2);

describe('sunTimes', () => {
  it('matches the published mid-January times', () => {
    const t = sunTimes({ y: 2027, m: 1, d: 15 }, BMT);
    near(t.riseMin, 6, 13);
    near(t.setMin, 17, 41);
    expect(Number.isInteger(t.riseMin) && Number.isInteger(t.setMin)).toBe(true);
  });

  it('matches the published mid-June times', () => {
    const t = sunTimes({ y: 2027, m: 6, d: 15 }, BMT);
    near(t.riseMin, 5, 22);
    near(t.setMin, 18, 14);
  });

  it('shifts with the UTC offset', () => {
    const local = sunTimes({ y: 2027, m: 1, d: 15 }, BMT);
    const utc = sunTimes({ y: 2027, m: 1, d: 15 }, BMT, 0);
    expect(local.setMin - utc.setMin).toBe(420);
  });
});
