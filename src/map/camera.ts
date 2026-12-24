/** Khung nhìn: ôm các điểm vào phần bản đồ không bị tấm kéo, bảng hay nút che. */
import { VISIBLE_PLACES } from '../data/places';
import { readLayout } from '../ui/shell/layout';
import { BMT_ORIGIN, type Place } from '../data/types';
import type { Day, MapMode, Stop } from './clusters';
import { homeCamera, homePoints, viewInsets, type Size } from './homeCamera';

type LngLat = [number, number];
export interface Covered { top: number; bottom: number }
export interface Scene {
  places: Place[];
  stops: Stop[];
  mode: MapMode;
  activeDay: Day | null;
  covered: Covered;
}

export const PITCH_3D = 55;
const PLAN_MAX_ZOOM = 13;
const CLUSTER_MAX_ZOOM = 17;

/** Đệm quanh vùng cần ôm. Điện thoại nằm ngang: bản đồ chỉ còn nửa màn, đệm PC ăn gần hết. */
function insetsFor(covered: Covered, plan = false) {
  const layout = readLayout();
  if (layout === 'ngang') return { top: covered.top + 48, bottom: covered.bottom + 24, left: 40, right: 72 };
  return viewInsets(layout === 'cot', covered, plan);
}

export const sizeOf = (host: HTMLElement): Size => ({
  width: host.clientWidth || window.innerWidth,
  height: host.clientHeight || window.innerHeight,
});

/** Toàn cảnh: khu Lịch trình ôm ngày đang xem, còn lại ôm các điểm gợi ý quanh BMT. */
export function homeView(host: HTMLElement, { places, stops, mode, activeDay, covered }: Scene, pitch: number) {
  const insets = insetsFor(covered, mode === 'lich-trinh');
  const ids = new Set(stops.filter((s) => activeDay === null || s.day === activeDay).map((s) => s.id));
  const day = mode === 'lich-trinh' ? places.filter((p) => ids.has(p.id)).map((p) => p.lngLat) : [];
  const camera = day.length
    ? homeCamera([...day, BMT_ORIGIN.lngLat], sizeOf(host), insets, PLAN_MAX_ZOOM)
    : homeCamera(homePoints(VISIBLE_PLACES), sizeOf(host), insets);
  return { center: camera.center, zoom: camera.zoom, pitch, bearing: 0 };
}

/** Tâm giữa các điểm của cụm, phóng đủ để chúng tách ra, lệch theo phần bị che. */
export function clusterView(host: HTMLElement, points: LngLat[], covered: Covered, zoomNow: number) {
  const size = sizeOf(host);
  const insets = insetsFor(covered);
  const fit = homeCamera(points, size, insets, CLUSTER_MAX_ZOOM);
  const middle = homeCamera(points, size, { top: 0, bottom: 0, left: 0, right: 0 }, CLUSTER_MAX_ZOOM);
  return {
    center: middle.center,
    zoom: Math.min(CLUSTER_MAX_ZOOM, Math.max(fit.zoom, zoomNow + 1.2)),
    offset: [(insets.left - insets.right) / 2, (insets.top - insets.bottom) / 2] as [number, number],
  };
}

/** Độ lệch để một điểm nằm giữa phần còn nhìn thấy; tấm chi tiết che quá nửa thì vẫn chừa chỗ. */
export function focusOffset(host: HTMLElement, covered: Covered): [number, number] {
  const hidden = Math.min(covered.bottom, sizeOf(host).height * 0.6);
  return [0, Math.round((covered.top - hidden) / 2)];
}
