import { describe, expect, it } from 'vitest';
import { openAt, openDuring } from './openHours';

const h = (hh: number, mm = 0) => hh * 60 + mm;
const daily = { open: [{ from: '07:00', to: '17:00' }] };
const night = { open: [{ from: '17:00', to: '01:00' }] };
/** Đóng thứ Hai, nghỉ trưa 11:30-13:30. */
const museum = { open: [{ days: [2, 3, 4, 5, 6, 0], from: '07:30', to: '11:30' }, { days: [2, 3, 4, 5, 6, 0], from: '13:30', to: '17:00' }] };

describe('openAt', () => {
  it('knows nothing without data', () => {
    expect(openAt({}, 2, h(9))).toEqual({ state: 'khong-ro' });
    expect(openAt({ open: [] }, 2, h(9))).toEqual({ state: 'khong-ro' });
    expect(openDuring({}, 2, h(9), h(10))).toBeNull();
  });
  it('says until when it is open, or when it opens', () => {
    expect(openAt(daily, 3, h(9))).toEqual({ state: 'mo', until: h(17) });
    expect(openAt(daily, 3, h(6))).toEqual({ state: 'dong', opensAt: h(7), closedAllDay: false });
    expect(openAt(daily, 3, h(17))).toEqual({ state: 'dong', closedAllDay: false });
  });
  it('handles a midday break and a closing day', () => {
    expect(openAt(museum, 2, h(12))).toEqual({ state: 'dong', opensAt: h(13, 30), closedAllDay: false });
    expect(openAt(museum, 1, h(9))).toEqual({ state: 'dong', closedAllDay: true });
    expect(openDuring(museum, 2, h(8), h(11, 30))).toBe(true);
    expect(openDuring(museum, 2, h(11), h(14))).toBe(false);
  });
  it('handles a place open from 17:00 to 1:00', () => {
    expect(openAt(night, 5, h(20))).toEqual({ state: 'mo', until: h(25) });
    expect(openAt(night, 5, h(0, 30))).toEqual({ state: 'mo', until: h(1) });
    expect(openAt(night, 5, h(24, 30))).toEqual({ state: 'mo', until: h(25) });
    expect(openAt(night, 5, h(1))).toEqual({ state: 'dong', opensAt: h(17), closedAllDay: false });
    expect(openDuring(night, 5, h(23), h(24, 45))).toBe(true);
    expect(openDuring(night, 5, h(23), h(25, 30))).toBe(false);
    expect(openDuring(night, 5, h(16), h(18))).toBe(false);
  });
  it('keeps the night hours of the day before, even into a closing day', () => {
    const sunday = { open: [{ days: [0], from: '17:00', to: '01:00' }] };
    expect(openAt(sunday, 1, h(0, 30))).toEqual({ state: 'mo', until: h(1) });
    expect(openAt(sunday, 0, h(0, 30))).toEqual({ state: 'dong', opensAt: h(17), closedAllDay: false });
  });
  it('without a weekday only concludes when every day agrees', () => {
    expect(openAt(daily, null, h(9))).toEqual({ state: 'mo', until: h(17) });
    expect(openAt(museum, null, h(9))).toEqual({ state: 'khong-ro' });
    expect(openDuring(museum, null, h(9), h(10))).toBeNull();
    expect(openDuring(museum, null, h(22), h(23))).toBe(false);
  });
});
