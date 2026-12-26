import { describe, expect, it } from 'vitest';
import { PLACES } from '../data/places';
import { matchesQuery, nameFirst, normalizeVi } from './search';

const found = (q: string) => PLACES.filter((p) => matchesQuery(p, q)).map((p) => p.name);

describe('search', () => {
  it('normalizeVi strips marks, including đ, and lowercases', () => {
    expect(normalizeVi('Đắk Lắk · Thác ĐRAY')).toBe('dak lak · thac dray');
    expect(normalizeVi('Hồ'.normalize('NFD'))).toBe('ho');
  });

  it('finds places typed without marks', () => {
    expect(found('ho lak')).toContain('Hồ Lắk: thuyền độc mộc');
    expect(found('dray')).toContain('Thác Dray Nur');
  });

  it('matches every word across name and address, in any order', () => {
    const place = { name: 'Quán Cà Te', address: '57 Nguyễn Khuyến' };
    expect(matchesQuery(place, 'khuyen ca')).toBe(true);
    expect(matchesQuery(place, 'ca te pho')).toBe(false);
    expect(matchesQuery(place, '  ')).toBe(true);
  });

  it('also reads the sunset, sunrise and photo labels, the dishes and the reason to go', () => {
    const place = { name: 'Quán A', goodFor: ['hoang-hon', 'binh-minh', 'chup-anh'] as const, dishes: ['Gà nướng'], why: 'Sân rộng nhìn ra đồng lúa.' };
    const p = { ...place, goodFor: [...place.goodFor] };
    for (const q of ['hoang hon', 'Bình minh', 'chup anh', 'ga nuong', 'dong lua', 'hoang h']) expect(matchesQuery(p, q), q).toBe(true);
    // Ngoài tên và địa chỉ phải đúng cả cụm, từ đầu chữ: kẻo "ho lak" khớp lung tung trong câu dài.
    expect(matchesQuery(p, 'lua dong')).toBe(false);
    expect(matchesQuery(p, 'uong')).toBe(false);
  });

  it('puts the places whose name matches first, keeping the order otherwise', () => {
    const list = [{ name: 'Đồi thông' }, { name: 'Tiệm Hoàng Hôn' }, { name: 'Bến nước' }, { name: 'Hoàng hôn quán' }];
    expect(nameFirst(list, 'hoang hon').map((p) => p.name)).toEqual(['Tiệm Hoàng Hôn', 'Hoàng hôn quán', 'Đồi thông', 'Bến nước']);
    expect(nameFirst(list, ' ')).toEqual(list);
  });

  it('finds the sunset spots of the real data', () => {
    expect(found('hoang hon').length).toBeGreaterThan(5);
  });
});
