/**
 * Dữ liệu chỉ trang chi tiết cần (src/data/placeDetails.json): nguồn, ảnh từ thứ hai. Tải khi mở trang đó;
 * service worker giữ sẵn file nên mất sóng vẫn có. Trường mới kiểu này thêm vào file đó, không vào places.json.
 */
import { useSyncExternalStore } from 'react';
import type { Photo } from '../../data/types';

export interface Checkin {
  spots: string[];
  light?: string;
  fee?: string;
}
export type PlaceDetails = Record<string, { sources: string[]; photos?: Photo[]; checkin?: Checkin }>;

/** Tải được một lần thì các trang sau hiện ngay, không chớp. */
let loaded: PlaceDetails | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const loadPlaceDetails = () =>
  import('../../data/placeDetails.json').then((m) => {
    loaded = m.default as PlaceDetails;
    listeners.forEach((tell) => tell());
  });

/** `null` là chưa tải xong. */
export const usePlaceDetails = () => useSyncExternalStore(subscribe, () => loaded);
