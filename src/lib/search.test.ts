import { describe, expect, it } from 'vitest';
import { PLACES } from '../data/places';
import { matchesQuery, normalizeVi } from './search';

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
});
