import { useCallback, useEffect, useRef } from 'react';

const isLayer = () => !!(window.history.state as { lop?: boolean } | null)?.lop;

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
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  return useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    if (isLayer()) window.history.back();
    else live.current();
  }, []);
}
