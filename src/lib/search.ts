import type { Place } from '../data/types';

/** Chữ thường, bỏ dấu tiếng Việt (đ không tách được bằng NFD nên đổi riêng). */
export function normalizeVi(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd');
}

/** Mọi từ trong câu tìm đều phải có trong tên hoặc địa chỉ. */
export function matchesQuery(place: Pick<Place, 'name' | 'address'>, q: string): boolean {
  const text = normalizeVi(`${place.name} ${place.address ?? ''}`);
  return normalizeVi(q).split(/\s+/).every((word) => text.includes(word));
}
