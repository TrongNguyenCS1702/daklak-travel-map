/** Địa chỉ trong trang (hash) ↔ khu đang xem. */
import { PLACES } from '../data/places';
import { CULTURE_SECTION_IDS, type CultureSectionId } from '../data/types';

export type Area = 'kham-pha' | 'lich-trinh' | 'cam-nang' | 'chuan-bi';
export type DayNumber = 1 | 2 | 3;
export type Route =
  | { area: 'kham-pha'; placeId?: string }
  | { area: 'lich-trinh'; day?: DayNumber }
  | { area: 'cam-nang'; sectionId?: CultureSectionId }
  | { area: 'chuan-bi' };

const PLACE_IDS = new Set(PLACES.map((p) => p.id));
const HOME: Route = { area: 'kham-pha' };

export const isShareHash = (hash: string) => hash.startsWith('#p=');

export function parseRoute(hash: string): Route {
  if (isShareHash(hash)) return { area: 'lich-trinh' };
  const [root, area, sub, ...rest] = hash.split('/');
  if (root !== '#' || rest.length) return HOME;
  if (area === 'kham-pha') return sub && PLACE_IDS.has(sub) ? { area, placeId: sub } : HOME;
  if (area === 'lich-trinh') {
    if (!sub) return { area };
    const day = /^ngay-([123])$/.exec(sub);
    return day ? { area, day: Number(day[1]) as DayNumber } : HOME;
  }
  if (area === 'cam-nang') {
    if (!sub) return { area };
    const sectionId = CULTURE_SECTION_IDS.find((id) => id === sub);
    return sectionId ? { area, sectionId } : HOME;
  }
  if (area === 'chuan-bi' && !sub) return { area };
  return HOME;
}

export function formatRoute(route: Route): string {
  const sub =
    route.area === 'kham-pha'
      ? route.placeId
      : route.area === 'lich-trinh'
        ? route.day && `ngay-${route.day}`
        : route.area === 'cam-nang'
          ? route.sectionId
          : undefined;
  return `#/${route.area}${sub ? `/${sub}` : ''}`;
}

/** Trang chi tiết là một lớp nằm trên danh sách. */
export const isDetail = (route: Route): boolean => route.area === 'kham-pha' && !!route.placeId;
