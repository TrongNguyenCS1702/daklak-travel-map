import { useEffect, useRef, type RefObject } from 'react';

/** Đưa focus tới phần tử mà không làm danh sách cuộn đi; trả về true nếu nhận được. */
function focusStill(el: HTMLElement | null | undefined): boolean {
  if (!el?.isConnected) return false;
  el.focus({ preventScroll: true });
  return document.activeElement === el;
}

export const cardSelector = (id: string) => `[data-id="${id}"] .the__mo`;

/**
 * Đóng chi tiết thì focus về đúng chỗ đã mở nó (thẻ hoặc cột mốc). Chỗ đó không còn, hay mở thẳng
 * bằng địa chỉ, thì về tên của danh sách.
 */
export function useReturnFocus(selectedId: string | null, list: RefObject<HTMLElement | null>) {
  const from = useRef<{ id: string; el: HTMLElement | null } | null>(null);
  const deepLink = useRef(selectedId);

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
    const direct = last.id === deepLink.current;
    deepLink.current = null;
    const card = list.current?.querySelector<HTMLElement>(cardSelector(last.id));
    if (!direct && (focusStill(last.el) || focusStill(card))) return;
    focusStill(list.current?.querySelector<HTMLElement>('.kp__dau'));
  }, [selectedId, list]);
}
