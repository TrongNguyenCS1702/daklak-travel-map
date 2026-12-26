import type { GoodFor, Place } from '../data/types';

/** Chữ thường, bỏ dấu tiếng Việt (đ không tách được bằng NFD nên đổi riêng). */
export function normalizeVi(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd');
}

/** Nhãn của `goodFor` mà người ta hay gõ vào ô tìm. */
const LABELS: Partial<Record<GoodFor, string>> = { 'hoang-hon': 'hoàng hôn', 'binh-minh': 'bình minh', 'chup-anh': 'chụp ảnh' };

const words = (q: string) => normalizeVi(q).trim().split(/\s+/);
const hasAll = (text: string, q: string) => words(q).every((word) => normalizeVi(text).includes(word));

/**
 * Mọi từ trong câu tìm đều có trong tên hoặc địa chỉ; hoặc cả cụm đứng liền (từ đầu chữ) trong một nhãn,
 * một món hay câu giới thiệu. Câu dài mà khớp rời từng từ thì ra lung tung.
 */
export function matchesQuery(place: Pick<Place, 'name' | 'address'> & Partial<Pick<Place, 'goodFor' | 'dishes' | 'why'>>, q: string): boolean {
  if (hasAll(`${place.name} ${place.address ?? ''}`, q)) return true;
  const phrase = ` ${words(q).join(' ')}`;
  const fields = [...(place.goodFor?.map((g) => LABELS[g] ?? '') ?? []), ...(place.dishes ?? []), place.why ?? ''];
  return fields.some((f) => ` ${normalizeVi(f).split(/[^a-z0-9]+/).join(' ')}`.includes(phrase));
}

/** Điểm khớp ngay ở tên lên trước; trong mỗi nhóm giữ thứ tự đang có. */
export function nameFirst<T extends Pick<Place, 'name'>>(places: T[], q: string): T[] {
  if (!q.trim()) return places;
  return [...places].sort((a, b) => Number(!hasAll(a.name, q)) - Number(!hasAll(b.name, q)));
}
