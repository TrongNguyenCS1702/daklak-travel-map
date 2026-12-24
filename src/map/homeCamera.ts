/**
 * Camera mặc định: nhìn thẳng xuống, tính tâm và mức zoom từ dữ liệu để mọi điểm gợi ý nằm trong
 * phần bản đồ không bị thanh lọc hay thanh đáy che.
 */
import { BMT_ORIGIN, type Place } from '../data/types';

type LngLat = [number, number];
export interface Size { width: number; height: number }
export interface Insets { top: number; bottom: number; left: number; right: number }
export interface Camera { center: LngLat; zoom: number; pitch: number }

export const HOME_PITCH = 0;
const TILE = 512;
const MAX_ZOOM = 14;

const mercX = (lng: number) => (lng + 180) / 360;
const mercY = (lat: number) => (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2;
const lngOf = (x: number) => x * 360 - 180;
const latOf = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

/** Điểm gợi ý của các cụm quanh BMT (bỏ cụm xa). */
export const homePoints = (places: Place[]): LngLat[] =>
  places.filter((p) => p.tier === 'goi-y' && p.cluster !== 'xa').map((p) => p.lngLat);

/** Đệm quanh vùng cần ôm, tính từ phần đang bị che (bản thiết kế mục 3, "Góc nhìn"). */
export function viewInsets(desktop: boolean, covered: { top: number; bottom: number }, plan = false): Insets {
  if (desktop) return { top: covered.top + 64, bottom: covered.bottom + 64, left: 120, right: 120 };
  // Lịch trình không có ô tìm, tấm lại cao: tận dụng dải bản đồ còn lại, chừa cột nút bên phải.
  if (plan) return { top: covered.top + 48, bottom: covered.bottom + 8, left: 36, right: 68 };
  // 112 đã gồm ô tìm nổi (covered.top), không cộng hai lần.
  return { top: Math.max(112, covered.top + 50), bottom: covered.bottom + 24, left: 40, right: 40 };
}

/** Mức zoom lớn nhất mà khung bao các điểm còn lọt vùng nhìn thấy, khung nằm giữa vùng đó. */
export function homeCamera(points: LngLat[], size: Size, insets: Insets, maxZoom = MAX_ZOOM): Camera {
  if (points.length === 0) return { center: BMT_ORIGIN.lngLat, zoom: 9, pitch: HOME_PITCH };
  const xs = points.map((p) => mercX(p[0]));
  const ys = points.map((p) => mercY(p[1]));
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  // Khung quá thấp thì vùng còn lại có thể âm: giữ ít nhất 1px để không ra NaN.
  const fit = Math.min(
    Math.max(size.width - insets.left - insets.right, 1) / ((right - left) * TILE),
    Math.max(size.height - insets.top - insets.bottom, 1) / ((bottom - top) * TILE),
  );
  const zoom = Math.min(Math.log2(fit), maxZoom);
  const world = TILE * 2 ** zoom;
  // Vùng nhìn thấy lệch khỏi giữa khung bản đồ nên dời tâm ngược lại phần lệch.
  const x = (left + right) / 2 - (insets.left - insets.right) / 2 / world;
  const y = (top + bottom) / 2 - (insets.top - insets.bottom) / 2 / world;
  return { center: [lngOf(x), latOf(y)], zoom, pitch: HOME_PITCH };
}
