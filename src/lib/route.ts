/** Địa chỉ trong trang (hash) ↔ khu đang xem. */
import { GUIDE } from '../content/guide';
import { VISIBLE_PLACES } from '../data/places';

export type Area = 'kham-pha' | 'lich-trinh' | 'cam-nang' | 'chuan-bi';
export type DayNumber = 1 | 2 | 3;
export type Route =
  | { area: 'kham-pha'; placeId?: string; hopY?: true }
  | { area: 'lich-trinh'; day?: DayNumber; build?: true; today?: true }
  | { area: 'cam-nang'; sectionId?: string }
  | { area: 'chuan-bi' };

// Điểm ẩn không có trang: địa chỉ của nó đưa về danh sách.
const PLACE_IDS = new Set(VISIBLE_PLACES.map((p) => p.id));
const HOME: Route = { area: 'kham-pha' };

/** Địa chỉ gọi tên một điểm không có hay đã ẩn: đưa về danh sách nhưng phải nói ra. */
export const isMissingPlace = (hash: string) => {
  const id = /^#\/kham-pha\/([^/]+)$/.exec(hash)?.[1];
  return id !== undefined && !PLACE_IDS.has(id);
};

export const isShareHash = (hash: string) => hash.startsWith('#p=');

/** Câu báo cho địa chỉ trỏ tới thứ không có; rỗng là địa chỉ dùng được. */
export function missingText(hash: string): string {
  if (isMissingPlace(hash)) return 'Không có địa điểm này nữa.';
  const path = hash.replace(/\/+$/, '');
  if (!path.startsWith('#/') || path === formatRoute(parseRoute(path))) return '';
  return /^#\/cam-nang\/[^/]+$/.test(path) ? 'Không có mục này trong cẩm nang.' : 'Không có trang này.';
}

export function parseRoute(hash: string): Route {
  if (isShareHash(hash)) return { area: 'lich-trinh' };
  const [root, area, sub, ...rest] = hash.split('/');
  if (root !== '#' || rest.length) return HOME;
  if (area === 'hop-y' && !sub) return { area: 'kham-pha', hopY: true };
  if (area === 'kham-pha') return sub && PLACE_IDS.has(sub) ? { area, placeId: sub } : HOME;
  if (area === 'lich-trinh') {
    if (!sub) return { area };
    if (sub === 'xep-giup') return { area, build: true };
    if (sub === 'hom-nay') return { area, today: true };
    const day = /^ngay-([123])$/.exec(sub);
    return day ? { area, day: Number(day[1]) as DayNumber } : HOME;
  }
  if (area === 'cam-nang') {
    if (!sub) return { area };
    return GUIDE.some((s) => s.id === sub) ? { area, sectionId: sub } : { area };
  }
  if (area === 'chuan-bi' && !sub) return { area };
  return HOME;
}

export function formatRoute(route: Route): string {
  if (route.area === 'kham-pha' && route.hopY) return '#/hop-y';
  const sub =
    route.area === 'kham-pha'
      ? route.placeId
      : route.area === 'lich-trinh'
        ? route.build
          ? 'xep-giup'
          : route.today
            ? 'hom-nay'
          : route.day && `ngay-${route.day}`
        : route.area === 'cam-nang'
          ? route.sectionId
          : undefined;
  return `#/${route.area}${sub ? `/${sub}` : ''}`;
}

export const isBuild = (route: Route): boolean => route.area === 'lich-trinh' && !!route.build;

/** Trang chi tiết là một lớp nằm trên danh sách. */
export const isDetail = (route: Route): boolean => route.area === 'kham-pha' && !!route.placeId;
