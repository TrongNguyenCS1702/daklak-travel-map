/** Ba phần đóng mở của khu Chuẩn bị, nhớ trong phiên. */
import { useState } from 'react';
import { readLayout } from '../shell/layout';

export const FOLD_KEY = 'dl-prep-open';
export type FoldId = 'dat' | 'mang' | 'phi';
export type Folds = Record<FoldId, boolean>;

/** Điện thoại chỉ mở "Cần đặt trước"; máy tính mở cả ba. */
function initial(): Folds {
  const wide = readLayout() !== 'tam';
  const base: Folds = { dat: true, mang: wide, phi: wide };
  try {
    return { ...base, ...(JSON.parse(window.sessionStorage.getItem(FOLD_KEY) ?? '{}') as Partial<Folds>) };
  } catch {
    return base;
  }
}

export function useFolds() {
  const [folds, setFolds] = useState(initial);
  const setFold = (id: FoldId, open: boolean) =>
    setFolds((now) => {
      const next = { ...now, [id]: open };
      try {
        window.sessionStorage.setItem(FOLD_KEY, JSON.stringify(next));
      } catch {
        /* không lưu được thì chỉ không nhớ */
      }
      return next;
    });
  return { folds, setFold };
}
