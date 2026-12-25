import { useEffect, useRef, type RefObject } from 'react';

/** Đưa focus tới phần tử mà không làm danh sách cuộn đi; trả về true nếu nhận được. */
function focusStill(el: HTMLElement | null | undefined): boolean {
  if (!el?.isConnected) return false;
  el.focus({ preventScroll: true });
  return document.activeElement === el;
}

export const cardSelector = (id: string) => `[data-id="${id}"] .the__mo`;

/**
 * Đóng chi tiết thì focus về đúng chỗ đã mở nó (thẻ hoặc cột mốc), không có thì thẻ của điểm đó,
 * thẻ cũng không còn thì về tên của danh sách.
 */
export function useReturnFocus(
  selectedId: string | null,
  list: RefObject<HTMLElement | null>,
  cluster?: string | null,
  /** Danh sách đang nằm dưới màn khác (Hợp ý): màn đó tự lo focus. */
  covered?: boolean,
) {
  const from = useRef<{ id: string; el: HTMLElement | null; cum?: boolean } | null>(null);
  const seen = useRef(cluster);
  // Bấm một cụm khi đang mở điểm: đóng ra thì đứng ở chip cụm, không phải thẻ cũ.
  if (seen.current !== cluster) {
    seen.current = cluster;
    if (cluster && from.current) from.current = { ...from.current, cum: true };
  }

  // Đọc ngay lúc vẽ: sau đó danh sách đã bị ẩn và focus đã rơi về body.
  if (selectedId && from.current?.id !== selectedId) {
    const active = document.activeElement;
    const outside = active instanceof HTMLElement && active !== document.body && !active.closest('.khu--chitiet');
    from.current = { id: selectedId, el: outside ? active : (from.current?.el ?? null) };
  }

  useEffect(() => {
    const last = from.current;
    if (selectedId || !last) return;
    from.current = null;
    if (covered) return;
    if (last.cum && focusStill(list.current?.querySelector<HTMLElement>('.chip--cum'))) return;
    const card = list.current?.querySelector<HTMLElement>(cardSelector(last.id));
    if (focusStill(last.el) || focusStill(card)) return;
    focusStill(list.current?.querySelector<HTMLElement>('.kp__dau'));
  }, [selectedId, list]);
}
