/**
 * Từ danh sách điểm và mức zoom ra danh sách cột mốc cần vẽ: gom cụm, gộp điểm cùng ngày, dời cột
 * chạm nhau và quyết định tên nằm bên nào. Hàm thuần, chỉ gọi khi bản đồ đã đứng yên.
 */
import type { Category, Cluster, Place } from '../data/types';
import { fmtMinutes } from '../lib/format';
import { placeLabels } from './labels';

export type Day = 1 | 2 | 3;
export interface Stop { day: Day; id: string; order: number; late?: boolean }
export type MapMode = 'kham-pha' | 'lich-trinh';
type LngLat = [number, number];
export interface Point { x: number; y: number }

export interface PinInput {
  places: Place[];
  stops: Stop[];
  mode: MapMode;
  activeDay: Day | null;
  zoom: number;
  selectedId: string | null;
  focusedId: string | null;
  project: (lngLat: LngLat) => Point;
  size: { width: number; height: number };
  /** Phút lái từ Buôn Ma Thuột. */
  drive: (id: string) => number;
  /** Đã thả tim: luôn là cột mốc. */
  liked?: string[];
  /** Luôn là chấm (ở Hợp ý: điểm chỉ một người thích). */
  dots?: string[];
}

export interface Pin {
  key: string;
  kind: 'place' | 'cluster';
  ids: string[];
  lngLat: LngLat;
  day: Day | null;
  /** Chữ trong cột: số thứ tự, "2, 3", số điểm của cụm; rỗng thì vẽ icon loại. */
  text: string;
  category: Category;
  wide: boolean;
  name: string;
  sub: string;
  unverified: boolean;
  selected: boolean;
  focused: boolean;
  /** Dời ngang để hai cột không đè nhau, px. */
  offsetX: number;
  /** Điểm hạng thấp nhìn từ xa: chấm tròn nằm dưới các cột. */
  dot: boolean;
  /** Tên đang ẩn mà sát mép phải: khi hiện thì mở sang trái. */
  flip?: boolean;
  /** Tên đặt bên nào; null là chỉ hiện khi rê, focus. */
  label: 'phai' | 'trai' | 'duoi' | null;
}

/** Dưới mức này thì gom theo vùng. */
const REGION_ZOOM = 9.3;
/** Từ mức này không gom nữa, chỉ dời cho khỏi đè. */
const STREET_ZOOM = 16;
/** Cụm mang tên vùng cho tới mức này; gần hơn thì một vùng tách thành nhiều cụm, gọi theo điểm đầu. */
const NAMED_ZOOM = 11;
/** Gần hơn mức này thì điểm hạng thấp cũng là cột mốc. */
const DOT_ZOOM = 10.5;
/** Lọc còn ít hơn số này thì điểm nào cũng là cột mốc. */
const FEW = 15;
const GAP = 40;
const PIN_H = 38;
/** Chỗ cần bên phải cột cho một cái tên. */
const FLIP_ROOM = 170;

const REGION: Record<Cluster, string | null> = {
  'trung-tam': 'Buôn Ma Thuột',
  'ven-bmt': 'Buôn Ma Thuột',
  'tay-bac-buon-don': 'Buôn Đôn',
  'nam-serepok': 'Thác Dray Nur',
  'ho-lak': 'Hồ Lắk',
  xa: null,
};
/** Nơi mang tên vùng: nhãn ghi đường tới đúng nơi đó, không phải tới điểm gần nhất trong vùng. */
const NAMESAKE: Record<string, string> = {
  'Buôn Đôn': 'cau-treo-buon-don',
  'Thác Dray Nur': 'dray-nur',
  'Hồ Lắk': 'ho-lak',
};
const TIER_RANK = { 'goi-y': 0, them: 1, 'lan-sau': 2 };

export const shortName = (name: string): string => name.split(/[:(]/)[0].trim();

/** [2, 3] → "2, 3"; bốn số liền → "1–4"; rời rạc nhiều quá → "1…5". */
export function stopText(orders: number[]): string {
  const n = [...orders].sort((a, b) => a - b);
  if (n.length <= 2) return n.join(', ');
  const run = n.every((v, i) => i === 0 || v === n[i - 1] + 1);
  return `${n[0]}${run ? '–' : '…'}${n[n.length - 1]}`;
}

/** Tên một nhóm điểm vừa bấm: tên vùng nếu cùng vùng, không thì tên điểm đầu. */
export function clusterName(ids: string[], places: Place[]): string {
  const group = ids.map((id) => places.find((p) => p.id === id)).filter((p): p is Place => !!p);
  const regions = new Set(group.map((p) => REGION[p.cluster]));
  const [region] = regions;
  return regions.size === 1 && region ? region : shortName(group[0]?.name ?? '');
}

function joinNames(names: string[]): string {
  const all = names.join(', ');
  return names.length > 1 && all.length > 30 ? `${names[0]} và ${names.length - 1} điểm nữa` : all;
}

interface Item { place: Place; point: Point; stop: Stop | null }

function groupItems(items: Item[], input: PinInput): Item[][] {
  const { zoom, mode } = input;
  // Điểm chỉ hiện là chấm (Hợp ý) cũng không gom: gom lại thành cột số như thể hai người cùng thích.
  const alone = (i: Item) => i.place.id === input.selectedId || i.place.id === input.focusedId || !!input.dots?.includes(i.place.id);
  const groups: Item[][] = [];
  const byRegion = new Map<string, Item[]>();
  const seeds: { day: Day | null; point: Point; group: Item[] }[] = [];
  for (const item of items) {
    if (alone(item) || zoom >= STREET_ZOOM) {
      groups.push([item]);
      continue;
    }
    const region = REGION[item.place.cluster];
    if (mode === 'kham-pha' && zoom < REGION_ZOOM) {
      const group = region ? byRegion.get(region) : undefined;
      if (group) group.push(item);
      else {
        groups.push([item]);
        if (region) byRegion.set(region, groups[groups.length - 1]);
      }
      continue;
    }
    const day = item.stop?.day ?? null;
    const seed = seeds.find((s) => s.day === day && Math.hypot(s.point.x - item.point.x, s.point.y - item.point.y) < GAP);
    if (seed) seed.group.push(item);
    else {
      groups.push([item]);
      seeds.push({ day, point: item.point, group: groups[groups.length - 1] });
    }
  }
  return groups;
}

function toPin(group: Item[], input: PinInput): Pin & { at: Point } {
  const ids = group.map((i) => i.place.id);
  const head = group[0].place;
  const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;
  const lngLat: LngLat = [mean(group.map((i) => i.place.lngLat[0])), mean(group.map((i) => i.place.lngLat[1]))];
  const days = new Set(group.map((i) => i.stop?.day ?? null));
  const day = days.size === 1 ? group[0].stop?.day ?? null : null;
  const many = group.length > 1;
  const stops = day !== null;
  const base: Pin = {
    key: ids.slice().sort().join('+'),
    kind: many && !stops ? 'cluster' : 'place',
    ids,
    lngLat,
    day,
    text: stops ? stopText(group.map((i) => i.stop!.order)) : many ? String(group.length) : '',
    category: head.category,
    wide: stops && many,
    name: shortName(head.name),
    sub: '',
    unverified: !many && head.unverified === true,
    selected: input.selectedId !== null && ids.includes(input.selectedId),
    focused: input.focusedId !== null && ids.includes(input.focusedId),
    offsetX: 0,
    label: null,
    dot:
      !many &&
      !stops &&
      head.id !== input.selectedId &&
      (!!input.dots?.includes(head.id) ||
        (!input.liked?.includes(head.id) && head.tier !== 'goi-y' && input.zoom < DOT_ZOOM && input.places.length >= FEW)),
  };
  if (many && stops) base.name = joinNames(group.map((i) => shortName(i.place.name)));
  if (base.kind === 'cluster') base.sub = `và ${group.length - 1} điểm nữa`;
  return { ...base, at: input.project(lngLat) };
}

/** Cụm lớn nhất của mỗi vùng mang tên vùng và số phút lái; cụm còn lại gọi theo điểm đầu. */
function nameRegions(pins: Pin[], input: PinInput) {
  if (input.zoom >= NAMED_ZOOM) return;
  const regionOf = new Map(input.places.map((p) => [p.id, REGION[p.cluster]]));
  const taken = new Set<string>();
  const clusters = pins.filter((p) => p.kind === 'cluster').sort((a, b) => b.ids.length - a.ids.length);
  for (const pin of clusters) {
    const regions = new Set(pin.ids.map((id) => regionOf.get(id) ?? null));
    const [region] = regions;
    if (regions.size !== 1 || !region || taken.has(region)) continue;
    taken.add(region);
    pin.name = region;
    // Nơi mang tên vùng đang bị lọc khỏi bản đồ thì ma trận vẫn có đường tới đó.
    pin.sub = NAMESAKE[region] ? fmtMinutes(input.drive(NAMESAKE[region])) : `trong ${fmtMinutes(Math.max(...pin.ids.map(input.drive)))}`;
    // Điểm chỉ biết tới xã không cắm cột nhưng danh sách của vùng vẫn liệt kê: đếm cả, cho hai số khớp nhau.
    if (input.mode !== 'kham-pha') continue;
    pin.ids = [...pin.ids, ...input.places.filter((p) => !p.hidden && p.coordPrecision === 'xa' && REGION[p.cluster] === region).map((p) => p.id)];
    pin.text = String(pin.ids.length);
  }
}

/** Cột ưu tiên giữ chỗ trước: đang chọn, đang xem, cụm, điểm trong lịch, điểm gợi ý. */
const rank = (p: Pin) => (p.selected ? 0 : p.focused ? 1 : p.kind === 'cluster' ? 2 : p.day !== null ? 3 : 4);

function nudge(pins: (Pin & { at: Point })[]) {
  const placed: { x: number; y: number; w: number }[] = [];
  for (const pin of pins) {
    // Cột đang chọn phóng to 1,18 và có hai vòng: chiếm chỗ như cột rộng.
    const w = pin.wide || pin.selected ? 52 : 34;
    const gapTo = (other: { w: number }) => GAP + (w - 34) / 2 + (other.w - 34) / 2;
    const free = (x: number) => placed.every((o) => Math.abs(o.x - x) >= gapTo(o) - 0.01 || Math.abs(o.y - pin.at.y) >= PIN_H);
    let x = pin.at.x;
    if (!free(x)) {
      const slots = placed.flatMap((o) => [o.x - gapTo(o), o.x + gapTo(o)]).filter(free);
      x = slots.sort((a, b) => Math.abs(a - pin.at.x) - Math.abs(b - pin.at.x))[0] ?? x;
    }
    pin.offsetX = Math.round(x - pin.at.x);
    placed.push({ x, y: pin.at.y, w });
  }
}

export function buildPins(input: PinInput): Pin[] {
  const stopOf = new Map(input.stops.map((s) => [s.id, s]));
  const visible = input.places
    // Toạ độ chỉ đúng tới xã thì không cắm cột: sẽ chỉ sai chỗ.
    .filter((p) => !p.hidden && p.coordPrecision !== 'xa')
    .filter((p) => {
      if (input.mode === 'kham-pha') return true;
      const stop = stopOf.get(p.id);
      return !!stop && (input.activeDay === null || stop.day === input.activeDay);
    });
  const items: Item[] = visible
    .map((place) => ({ place, point: input.project(place.lngLat), stop: stopOf.get(place.id) ?? null }))
    .sort((a, b) => TIER_RANK[a.place.tier] - TIER_RANK[b.place.tier] || (a.stop?.order ?? 99) - (b.stop?.order ?? 99));
  const pins = groupItems(items, input)
    .map((g) => toPin(g, input))
    .sort((a, b) => rank(a) - rank(b));
  nameRegions(pins, input);
  // Chấm không giữ chỗ: không đẩy cột nào, tên chỉ hiện khi rê, focus.
  const posts = pins.filter((p) => !p.dot);
  nudge(posts);
  placeLabels(
    posts.map((p) => ({ pin: p, x: p.at.x + p.offsetX, y: p.at.y })),
    input.size,
  );
  return pins.map(({ at, ...pin }) =>
    !pin.label && at.x + pin.offsetX > input.size.width - FLIP_ROOM ? { ...pin, flip: true } : pin,
  );
}
