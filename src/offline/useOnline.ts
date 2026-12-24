import { useSyncExternalStore } from 'react';

const subscribe = (changed: () => void) => {
  window.addEventListener('online', changed);
  window.addEventListener('offline', changed);
  return () => {
    window.removeEventListener('online', changed);
    window.removeEventListener('offline', changed);
  };
};

/** false chỉ khi máy chắc chắn không có mạng; sóng yếu vẫn là true. */
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine);
