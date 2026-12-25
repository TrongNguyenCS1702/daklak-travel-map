import type { Area } from '../../lib/route';
import { loadPlaceDetails } from '../explore/placeDetails';
import lazyPanel from '../shell/lazyPanel';

export const ItineraryArea = lazyPanel(() => import('./ItineraryArea'), 'Lịch trình');
export const GuideArea = lazyPanel(() => import('./GuideArea'), 'Cẩm nang');
export const PrepareArea = lazyPanel(() => import('./PrepareArea'), 'Chuẩn bị');

export const BuildArea = lazyPanel(() => import('../build/BuildView'), 'Xếp lịch giúp mình');

const BY_AREA: Partial<Record<Area, { preload: () => Promise<void> }>> = {
  'lich-trinh': ItineraryArea,
  'cam-nang': GuideArea,
  'chuan-bi': PrepareArea,
};
export const preloadArea = (area: Area) => void BY_AREA[area]?.preload();
/** Dữ liệu chỉ trang chi tiết cần: lấy sẵn cùng các khu; lấy hỏng thì trang đó tự báo và cho thử lại. */
const detailData = () => [loadPlaceDetails(), import('../../data/videos.json')].map((load) => load.catch(() => {}));
export const preloadAreas = () => Promise.all([...[...Object.values(BY_AREA), BuildArea].map((p) => p.preload()), ...detailData()]);

/** Sau khi trang tải xong và máy rảnh thì lấy nốt các khu còn lại. */
export function preloadWhenIdle(): () => void {
  let timer: ReturnType<typeof setTimeout>;
  let idle = 0;
  const run = () => void preloadAreas();
  const schedule = () => {
    if (window.requestIdleCallback) idle = window.requestIdleCallback(run, { timeout: 4000 });
    else timer = setTimeout(run, 1500);
  };
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule, { once: true });
  return () => {
    window.removeEventListener('load', schedule);
    window.cancelIdleCallback?.(idle);
    clearTimeout(timer);
  };
}
