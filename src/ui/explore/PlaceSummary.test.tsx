// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PLACES } from '../../data/places';
import type { Place } from '../../data/types';
import PlaceSummary, { hoursShort, lightShort, priceShort } from './PlaceSummary';

afterEach(cleanup);

const place = (over: Partial<Place>): Place => ({ ...PLACES[0], hours: undefined, open: undefined, ticket: undefined, priceFrom: undefined, priceTo: undefined, ...over });
const day = (from: string, to: string, days?: number[]) => ({ from, to, days });

describe('short opening hours', () => {
  it('is one short line, or nothing', () => {
    expect(hoursShort(place({ hours: '06:00-18:00', open: [day('06:00', '18:00')] }))).toBe('Mở 06:00–18:00');
    expect(hoursShort(place({ hours: 'Khoảng 07:30-20:30 (quán đăng)' }))).toBe('Mở khoảng 07:30–20:30');
    expect(hoursShort(place({ hours: '07:00-18:00 (một nguồn, 4/2025), hỏi lại nếu định ngồi tới tối' }))).toBe('Mở 07:00–18:00');
    expect(hoursShort(place({ hours: '17:00–24:00', open: [day('17:00', '23:59')] }))).toBe('Mở 17:00–24:00');
    expect(hoursShort(place({ hours: 'Cả ngày' }))).toBe('Mở cả ngày');
    expect(hoursShort(place({}))).toBeNull();
  });
  it('keeps the closed day when the week is uneven', () => {
    const museum = [day('08:00', '17:00', [2, 3, 4, 5]), day('08:00', '16:00', [6, 0])];
    expect(hoursShort(place({ hours: 'x', open: museum }))).toBe('Mở từ 08:00, nghỉ thứ Hai');
    const prison = [day('07:30', '11:30', [2, 3, 4, 5, 6, 0]), day('13:30', '17:00', [2, 3, 4, 5, 6, 0])];
    expect(hoursShort(place({ hours: 'x', open: prison }))).toBe('07:30–11:30, 13:30–17:00, nghỉ thứ Hai');
  });
});

describe('short price', () => {
  it('uses the price of the place, else the main figure of the ticket', () => {
    expect(priceShort(place({ category: 'ca-phe', priceFrom: 30000, priceTo: 50000 }))).toBe('30.000–50.000đ/người');
    expect(priceShort(place({ ticket: 'Người lớn 50.000đ, trẻ em 30.000đ (7/2026).' }))).toBe('Vé 50.000đ');
    expect(priceShort(place({ ticket: 'Vé vào cổng khoảng 40.000-50.000đ, lễ có thể cao hơn.' }))).toBe('Vé khoảng 40.000–50.000đ');
    expect(priceShort(place({ ticket: 'Tour voi nửa ngày: người lớn đầu tiên 850.000đ' }))).toBe('Tour từ 850.000đ');
    expect(priceShort(place({ ticket: 'Ngắm hồ miễn phí; thuyền khoảng 150.000đ' }))).toBe('Vé: miễn phí');
    expect(priceShort(place({ ticket: 'Vào uống nước thì trả tiền nước.' }))).toBeNull();
    expect(priceShort(place({}))).toBeNull();
  });
});

describe('short good light', () => {
  it('keeps the first idea only', () => {
    expect(lightShort('ban ngày; dịp Giáng sinh thì buổi tối có đèn')).toBe('ban ngày');
    expect(lightShort('xế chiều tới chạng vạng, lúc đốt lửa trại')).toBe('xế chiều tới chạng vạng');
    expect(lightShort('sáng, hoặc cuối chiều')).toBe('sáng, hoặc cuối chiều');
  });
});

describe('the summary row', () => {
  const lines = (p: Place) => {
    cleanup();
    return [...render(<PlaceSummary place={p} />).container.querySelectorAll('li')].map((li) => li.textContent);
  };
  it('shows only what is known, at once: nothing waits for the detail data', () => {
    const lake = PLACES.find((p) => p.id === 'ho-lak')!;
    expect(lines(lake)).toEqual(['Vé: miễn phí', 'Nắng đẹp: sáng sớm hoặc hoàng hôn']);
    expect(lines(place({ id: 'khong-co' }))).toEqual([]);
  });
});
