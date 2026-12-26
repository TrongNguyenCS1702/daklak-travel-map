/** Lọc, sắp xếp, gợi ý bộ lọc. Hàm thuần: nơi gọi đưa vào tim, lịch và giờ lái. */
import { EDITOR_ORDER } from '../data/editorOrder';
import { BMT_ORIGIN, TIERS, type Category, type Cluster, type Place } from '../data/types';
import { servesMeal } from './meals';
import { matchesQuery, normalizeVi } from './search';

export type Need = 'checkin' | 'tim' | 'chua-lich' | 'trua' | 'gan' | 'mien-phi' | 'toi' | 'mua' | 'hoang-hon';
export const NEED_LABEL: Record<Need, string> = {
  checkin: 'Check-in',
  tim: 'Đã thả tim',
  'chua-lich': 'Chưa có trong lịch',
  trua: 'Ăn trưa',
  gan: 'Trong 15 phút',
  'mien-phi': 'Miễn phí',
  toi: 'Buổi tối',
  mua: 'Hợp ngày mưa',
  'hoang-hon': 'Hoàng hôn',
};
export const NEEDS = Object.keys(NEED_LABEL) as Need[];

export interface Filters {
  categories: Category[];
  needs: Need[];
}
export const NO_FILTERS: Filters = { categories: [], needs: [] };

export type SortKey = 'nen' | 'bmt' | 'lich';
export const SORT_LABEL: Record<SortKey, string> = {
  nen: 'Nên đi trước',
  bmt: 'Gần Buôn Ma Thuột',
  lich: 'Gần điểm đang có trong lịch',
};

export interface Ctx {
  liked: ReadonlySet<string>;
  /** Id mọi điểm đang có trong lịch, kể cả mục Chưa xếp. */
  planned: ReadonlySet<string>;
  drive: (a: string, b: string) => number;
}

const NEAR_MIN = 15;

export { EDITOR_ORDER };

/** Thiếu dữ liệu thì không lọt, không đoán. */
const MEETS: Record<Need, (p: Place, ctx: Ctx) => boolean> = {
  checkin: (p) => !!p.checkin,
  tim: (p, c) => c.liked.has(p.id),
  'chua-lich': (p, c) => !c.planned.has(p.id),
  trua: (p) => servesMeal(p, 'trua'),
  gan: (p, c) => p.coordPrecision !== 'xa' && c.drive(BMT_ORIGIN.id, p.id) <= NEAR_MIN,
  'mien-phi': (p) => !!p.goodFor?.includes('mien-phi'),
  toi: (p) => p.category !== 'luu-tru' && (p.bestSlot === 'toi' || !!p.meals?.includes('toi')),
  mua: (p) => !!p.goodFor?.includes('mua-mua'),
  'hoang-hon': (p) => !!p.goodFor?.includes('hoang-hon'),
};

export function filterBy(places: Place[], query: string, { categories, needs }: Filters, ctx: Ctx): Place[] {
  return places.filter(
    (p) =>
      (categories.length === 0 || categories.includes(p.category)) &&
      needs.every((n) => MEETS[n](p, ctx)) &&
      matchesQuery(p, query),
  );
}

const flip = <T>(list: T[], x: T): T[] => (list.includes(x) ? list.filter((v) => v !== x) : [...list, x]);
export const toggleNeed = (f: Filters, n: Need): Filters => ({ ...f, needs: flip(f.needs, n) });
export const toggleCategory = (f: Filters, c: Category): Filters => ({ ...f, categories: flip(f.categories, c) });

/** Số điểm mà một chip đang tắt sẽ góp vào (loại) hay còn lại (nhu cầu) nếu bật. */
export function countIf(places: Place[], query: string, f: Filters, ctx: Ctx, change: { need: Need } | { category: Category }): number {
  const next =
    'need' in change
      ? { ...f, needs: [...new Set([...f.needs, change.need])] }
      : { ...f, categories: [change.category] };
  return filterBy(places, query, next, ctx).length;
}

export interface Relaxed {
  label: string;
  count: number;
  next: Filters;
}

/** Không còn điểm nào: bỏ riêng một nhu cầu (hay mọi loại) cho nhiều kết quả nhất. */
export function relax(places: Place[], query: string, f: Filters, ctx: Ctx): Relaxed | null {
  const options = [
    ...f.needs.map((n) => ({ label: NEED_LABEL[n], next: toggleNeed(f, n) })),
    ...(f.categories.length ? [{ label: 'lọc theo loại', next: { ...f, categories: [] } }] : []),
  ].map((o) => ({ ...o, count: filterBy(places, query, o.next, ctx).length }));
  const best = options.sort((a, b) => b.count - a.count)[0];
  return best?.count ? best : null;
}

export function sortPlaces(places: Place[], key: SortKey, ctx: Ctx): Place[] {
  const tier = (p: Place) => TIERS.indexOf(p.tier);
  const fromTown = (p: Place) => ctx.drive(BMT_ORIGIN.id, p.id);
  const rank = (p: Place): number[] => {
    // Không tính tim: chạm tim mà thẻ nhảy chỗ thì khó theo; đã có lọc "Đã thả tim".
    if (key === 'nen') {
      const picked = EDITOR_ORDER.indexOf(p.id);
      return picked >= 0 ? [0, picked, 0, 0] : [1, tier(p), p.photos.length ? 0 : 1, fromTown(p)];
    }
    if (key === 'lich' && ctx.planned.size) {
      // Tìm chỗ đi thêm: điểm đã có trong lịch xuống cuối.
      if (ctx.planned.has(p.id)) return [1, 0, tier(p)];
      return [0, Math.min(...[...ctx.planned].map((id) => ctx.drive(id, p.id))), tier(p)];
    }
    return [fromTown(p), tier(p)];
  };
  return places
    .map((p) => ({ p, r: rank(p) }))
    .sort((a, b) => a.r.reduce((diff, v, i) => diff || v - b.r[i], 0))
    .map((x) => x.p);
}

const HINTS: [Need, string][] = [
  ['mien-phi', 'mien phi'],
  ['toi', 'toi'],
  ['mua', 'mua'],
  ['trua', 'trua'],
  ['gan', 'gan'],
];

/** Câu tìm có chữ gọi đúng một bộ lọc thì gợi ý bộ lọc đó. */
export function searchHints(query: string): Need[] {
  const text = ` ${normalizeVi(query).trim().split(/\s+/).join(' ')} `;
  return HINTS.filter(([, word]) => text.includes(` ${word} `)).map(([need]) => need);
}

const AREA_NAME: Record<Cluster, string> = {
  'trung-tam': 'Buôn Ma Thuột',
  'ven-bmt': 'Buôn Ma Thuột',
  'nam-serepok': 'Phía thác Dray Nur',
  'tay-bac-buon-don': 'Buôn Đôn',
  'ho-lak': 'Hồ Lắk',
  xa: 'Xa hơn',
};

/** Nhóm theo khu; khu nào có điểm đứng trước trong danh sách thì lên trước. */
export function groupByArea(places: Place[]): { name: string; places: Place[] }[] {
  const groups = new Map<string, Place[]>();
  for (const p of places) {
    const name = AREA_NAME[p.cluster];
    const group = groups.get(name);
    if (group) group.push(p);
    else groups.set(name, [p]);
  }
  return [...groups].map(([name, list]) => ({ name, places: list }));
}
