import { useCallback, useEffect, useRef } from 'react';

const isLayer = () => !!(window.history.state as { lop?: boolean } | null)?.lop;

/** Số lớp đang mở thật; mục `lop` trong lịch sử mà không có lớp nào là mục thừa. */
let open = 0;
let unwinding = false;

/**
 * Bỏ mục lịch sử thừa (tải lại trang khi lớp đang mở, hay bấm Tiến sau khi đã đóng), để Back không
 * tốn một lần bấm mà chẳng thấy gì. Đặt ở khu có mở lớp.
 */
export function useStaleLayerGuard() {
  useEffect(() => {
    const drop = () => {
      if (unwinding || open > 0 || !isLayer()) return;
      unwinding = true;
      window.history.back();
    };
    const onPop = () => {
      unwinding = false;
      drop();
    };
    window.addEventListener('popstate', onPop);
    drop();
    return () => window.removeEventListener('popstate', onPop);
  }, []);
}

/**
 * Lớp nằm trên trang đang mở: thêm một mục lịch sử cùng địa chỉ để nút Back đóng lớp trước.
 * Giữ nguyên trạng thái sẵn có của `useRoute`. Trả về hàm đóng lớp.
 */
export function useBackLayer(onClose: () => void) {
  const live = useRef(onClose);
  live.current = onClose;
  const leaving = useRef(false);

  useEffect(() => {
    if (!isLayer()) window.history.pushState({ ...window.history.state, lop: true }, '');
    const onPop = () => {
      if (!isLayer()) live.current();
    };
    window.addEventListener('popstate', onPop);
    open++;
    return () => {
      open--;
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  return useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    if (isLayer()) window.history.back();
    else live.current();
  }, []);
}
