import type { Place } from '../data/types';

/** Chặng có qua thuyền: đúng một đầu nằm bên kia nước. Hai đầu cùng khu thì không. */
export const byBoat = (from?: Place, to?: Place): boolean => !!from?.board !== !!to?.board;

/** "20 phút lái", "20 phút đi, gồm thuyền", hoặc "5 phút đi" giữa hai điểm cùng khu bên kia nước. */
export function travelText(duration: string, from?: Place, to?: Place): string {
  if (byBoat(from, to)) return `${duration} đi, gồm thuyền`;
  return `${duration} ${from?.board ? 'đi' : 'lái'}`;
}
