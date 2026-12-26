import { describe, expect, it } from 'vitest';
import { hasClosingTime, stayText } from './placeText';

describe('stayText', () => {
  it('says eating, sitting or playing, and nothing for a place to sleep', () => {
    expect(stayText({ category: 'an-uong', durationMin: 45 })).toBe('ăn 45 phút');
    expect(stayText({ category: 'ca-phe', durationMin: 60 })).toBe('ngồi 1 giờ');
    expect(stayText({ category: 'thien-nhien', durationMin: 90 })).toBe('chơi 1 giờ 30');
    expect(stayText({ category: 'luu-tru', durationMin: 180 })).toBeNull();
  });
});

describe('hasClosingTime', () => {
  const at = (name: string, category: 'an-uong' | 'ca-phe' | 'buon-lang' | 'thien-nhien', ticket?: string, free = false) =>
    hasClosingTime({ name, category, ...(ticket && { ticket }), ...(free && { goodFor: ['mien-phi' as const] }) });
  it('is true for eateries, cafes, museums, pagodas and ticketed grounds', () => {
    expect(at('Quán Cơm', 'an-uong')).toBe(true);
    expect(at('Cà phê Vườn', 'ca-phe')).toBe(true);
    expect(at('Bảo tàng Đắk Lắk', 'buon-lang')).toBe(true);
    expect(at('Chùa Sắc tứ Khải Đoan', 'buon-lang', 'Miễn phí', true)).toBe(true);
    expect(at('Thác Dray Nur', 'thien-nhien', 'Khoảng 30.000đ')).toBe(true);
    expect(at('Hồ Ea Kao', 'thien-nhien', 'Khu du lịch ven hồ: khoảng 30.000đ')).toBe(true);
  });
  it('is false for villages, lakes and open streets', () => {
    expect(at('Buôn Jun', 'buon-lang')).toBe(false);
    expect(at('Hồ Lắk: thuyền độc mộc', 'thien-nhien', 'Ngắm hồ miễn phí; thuyền tính riêng')).toBe(false);
    expect(at('Đường sách Buôn Ma Thuột', 'ca-phe', undefined, true)).toBe(false);
  });
});
