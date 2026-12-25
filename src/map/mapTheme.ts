/**
 * Đổi style OpenFreeMap liberty sang bản đồ địa hình của thiết kế (đợt 2, mục 3): màu theo độ cao, bóng núi,
 * thành phố là mảng đất đỏ, đường đi trong ngày nằm giữa đường xá và nhãn.
 */
import type { LayerSpecification, Map as MLMap, SourceSpecification, StyleSpecification } from 'maplibre-gl';
import type { Day } from './clusters';

export const TERRARIUM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

export const COLORS = {
  nen: '#C3D3A0',
  nuoc: '#3E97BC',
  chuNuoc: '#08364B',
  dan: '#D4866B',
  rung: '#4F8A5C',
  duong: '#FFFFFF',
  vien: '#A98F7C',
  muc: '#25140F',
  muc2: '#65493F',
} as const;

type Palette = Record<keyof typeof COLORS | 'vienChu' | 'vienChuNuoc' | 'nha' | 'vienNha' | 'sanBay' | 'duongBang', string>;
const LIGHT: Palette = {
  ...COLORS, vienChu: 'rgba(255, 255, 255, 0.85)', vienChuNuoc: '#FFFFFF', nha: '#C97C62', vienNha: '#B56A51', sanBay: '#E2D6C8', duongBang: '#F7F1EC',
};
/** Bản tối: bản đồ sáng hơn mặt bảng một bậc và ngả lam lục, đường sáng hơn đất, chữ sáng viền tối. */
const DARK: Palette = {
  nen: '#495841', nuoc: '#3389AB', chuNuoc: '#E8F7FC', dan: '#8F5642', rung: '#2E5A40', duong: '#CDBFAE', vien: '#2B2A22',
  muc: '#F8EFEA', muc2: '#D2BDB3', vienChu: 'rgba(26, 16, 13, 0.85)', vienChuNuoc: '#1A100D', nha: '#9E6450', vienNha: '#B27762',
  sanBay: '#5D5A4B', duongBang: '#B9AC9B',
};

export const DAY_COLORS: Record<Day, string> = { 1: '#B5381A', 2: '#3346B0', 3: '#F0B31E' };

/** Màu theo đất thật tháng 1: rừng khộp ngả vàng rơm, cao nguyên xanh nhạt, núi lam đậm, đỉnh phủ sương. */
export const ELEVATION_STOPS: [number, string][] = [
  [150, '#EBD49C'], [250, '#E6D49C'], [350, '#D9D59B'], [450, '#C3D3A0'], [550, '#A5C892'], [700, '#8DBB88'],
  [900, '#7CAE82'], [1200, '#69A07E'], [1600, '#5C9583'], [2000, '#62949A'], [2400, '#D3E1E4'],
];

export const ELEVATION_STOPS_DARK: [number, string][] = [
  [150, '#75583B'], [250, '#6C563B'], [350, '#5C563C'], [450, '#495841'], [550, '#3A5446'], [700, '#304D47'],
  [900, '#2D4644'], [1200, '#2B4548'], [1600, '#325055'], [2000, '#43666B'], [2400, '#8CA9AB'],
];
/** Màu đường đi trên nền tối: sáng hơn cột mốc cùng ngày. */
const DAY_COLORS_DARK: Record<Day, string> = { 1: '#F27F57', 2: '#9AA9FA', 3: '#F0B31E' };

/** DEM chi tiết hơn mức 12 không thấy khác trên bản đồ này mà tốn tile. */
const dem: SourceSpecification = {
  type: 'raster-dem',
  tiles: [TERRARIUM_URL],
  encoding: 'terrarium',
  tileSize: 256,
  maxzoom: 12,
  attribution: 'Terrain: Mapzen / AWS Terrain Tiles',
};

type Layer = {
  id: string;
  type: string;
  minzoom?: number;
  paint?: Record<string, unknown>;
  layout?: Record<string, unknown>;
};

const hidden = (l: Layer): Layer => ({ ...l, layout: { ...l.layout, visibility: 'none' } });
const painted = (l: Layer, paint: Record<string, unknown>, minzoom?: number): Layer => ({
  ...l,
  ...(minzoom === undefined ? {} : { minzoom: Math.max(l.minzoom ?? 0, minzoom) }),
  paint: { ...l.paint, ...paint },
});

const HIDE = /^(natural_earth|landcover_(grass|ice|wetland|sand)|landuse_(pitch|track|cemetery|hospital|school)|park_outline|building-3d|road_area_pattern|aeroway_taxiway|boundary_3|boundary_disputed)$|_rail|^poi_|shield|one_way/;
const MINOR_ROAD = /minor|service|track|path|street|link/;
const VIETNAMESE = ['coalesce', ['get', 'name:vi'], ['get', 'name:latin']];

function themeLayer(layer: Layer, c: Palette): Layer {
  const { id, type } = layer;
  if (HIDE.test(id)) return hidden(layer);
  if (id === 'background') return painted(layer, { 'background-color': c.nen });
  if (type === 'symbol') {
    const water = id.startsWith('water');
    const themed = painted(layer, {
      'text-color': water ? c.chuNuoc : c.muc,
      'text-halo-color': water ? c.vienChuNuoc : c.vienChu,
      'text-halo-width': 1.5,
      'text-opacity': 1,
    }, id === 'label_other' || id === 'label_village' ? 12 : undefined);
    // Chỉ chữ Latinh: bên kia biên giới không hiện chữ Khmer, Lào.
    const layout: Record<string, unknown> = { ...themed.layout, 'text-field': VIETNAMESE };
    // Tổ dân phố, xóm: chữ thường, không in hoa giãn chữ.
    if (id === 'label_other') Object.assign(layout, { 'text-transform': 'none', 'text-letter-spacing': 0 });
    // Tên thành phố nằm dưới chấm, nhường phía trên cho cột mốc.
    if (id.startsWith('label_city')) Object.assign(layout, { 'text-anchor': 'top', 'text-offset': [0, 0.9] });
    // "Tổ dân phố 7" không giúp gì cho khách: bỏ.
    const filter =
      id === 'label_other'
        ? ['all', (layer as { filter?: unknown }).filter ?? true, ['!', ['in', 'Tổ dân phố', ['coalesce', ['get', 'name'], '']]]]
        : undefined;
    return { ...themed, layout, ...(filter ? { filter } : {}) };
  }
  if (id === 'water') return painted(layer, { 'fill-color': c.nuoc });
  if (id.startsWith('waterway')) return painted(layer, { 'line-color': c.nuoc });
  if (id === 'park' || id === 'landcover_wood') return painted(layer, { 'fill-color': c.rung, 'fill-opacity': 0.18 });
  if (id === 'landuse_residential') return painted(layer, { 'fill-color': c.dan, 'fill-opacity': 0.7 });
  if (id === 'building') return painted(layer, { 'fill-color': c.nha, 'fill-outline-color': c.vienNha });
  if (id.startsWith('aeroway')) return painted(layer, type === 'fill' ? { 'fill-color': c.sanBay } : { 'line-color': c.duongBang });
  if (id.startsWith('boundary')) return painted(layer, { 'line-color': c.muc2, 'line-opacity': 0.35 });
  if (type === 'line') {
    const color = id.includes('casing') ? c.vien : id.includes('path') ? c.vien : c.duong;
    return painted(layer, { 'line-color': color }, MINOR_ROAD.test(id) ? 11 : undefined);
  }
  return layer;
}

/** Thứ tự từ dưới lên: nền, độ cao, bóng núi, rừng, nước, khu dân cư, công trình, đường, ranh giới, nhãn. */
function rank({ id, type }: Layer): number {
  if (id === 'background' || id === 'natural_earth') return 0;
  if (type === 'symbol') return 9;
  if (id.startsWith('park') || id.startsWith('landcover')) return 3;
  if (id.startsWith('water')) return 4;
  if (id === 'landuse_residential') return 5;
  if (id.startsWith('boundary')) return 8;
  return type === 'line' ? 7 : 6;
}

const relief = (dark: boolean): Layer[] => [
  {
    id: 'do-cao',
    type: 'color-relief',
    source: 'dem-mau',
    paint: {
      'color-relief-opacity': 1,
      'color-relief-color': ['interpolate', ['linear'], ['elevation'], ...(dark ? ELEVATION_STOPS_DARK : ELEVATION_STOPS).flat()],
    },
  } as Layer,
  {
    id: 'bong-nui',
    type: 'hillshade',
    source: 'dem-mau',
    paint: {
      'hillshade-exaggeration': 0.45,
      'hillshade-shadow-color': dark ? '#141F1B' : '#2B4438',
      'hillshade-highlight-color': dark ? '#A3AB8C' : '#FFFDF2',
      'hillshade-accent-color': dark ? '#24342C' : '#4A6F58',
      'hillshade-illumination-direction': 315,
    },
  } as Layer,
];

/** Ba ngày: liền, gạch 14-7, chấm. Số trong dasharray tính theo bề rộng nét. */
const ROUTE_STYLE: Record<Day, { line: number; casing: number; casingColor: string; dash?: number[]; casingDash?: number[] }> = {
  1: { line: 4.5, casing: 8, casingColor: '#FFFFFF' },
  2: { line: 5, casing: 8.5, casingColor: '#FFFFFF', dash: [2.8, 1.4] },
  3: { line: 6, casing: 9, casingColor: COLORS.muc, dash: [0, 2], casingDash: [0, 1.333] },
};

export const ROUTE_SOURCE = 'duong-di';
export const routeLayerIds = (day: Day) => [`di-${day}-vien`, `di-${day}`, `di-${day}-thang`];

function routeLayers(day: Day, dark: boolean): Layer[] {
  const color = (dark ? DAY_COLORS_DARK : DAY_COLORS)[day];
  const s = ROUTE_STYLE[day];
  const [casingId, lineId, straightId] = routeLayerIds(day);
  const make = (id: string, straight: boolean, color: string, width: number, dash?: number[]) =>
    ({
      id,
      type: 'line',
      source: ROUTE_SOURCE,
      filter: ['all', ['==', ['get', 'day'], day], ['==', ['get', 'thang'], straight]],
      layout: { 'line-join': 'round', 'line-cap': dash && dash[0] > 0 ? 'butt' : 'round' },
      paint: { 'line-color': color, 'line-width': width, ...(dash ? { 'line-dasharray': dash } : {}) },
    }) as Layer;
  return [
    make(casingId, false, dark ? '#1A100D' : s.casingColor, s.casing, s.casingDash),
    make(lineId, false, color, s.line, s.dash),
    // Chưa có đường thật: nét đứt mảnh, không giả làm đường xe chạy.
    make(straightId, true, day === 3 && !dark ? '#8A6410' : color, 2, [2, 2]),
  ];
}

export function applyTheme(style: StyleSpecification, dark = false): StyleSpecification {
  const themed = (style.layers as unknown as Layer[]).map((l) => themeLayer(l, dark ? DARK : LIGHT));
  const layers = [...themed, ...relief(dark)].sort((a, b) => {
    const order = (l: Layer) => (l.id === 'do-cao' ? 1 : l.id === 'bong-nui' ? 2 : rank(l));
    return order(a) - order(b);
  });
  const firstLabel = layers.findIndex((l) => l.type === 'symbol');
  layers.splice(firstLabel < 0 ? layers.length : firstLabel, 0, ...routeLayers(3, dark), ...routeLayers(2, dark), ...routeLayers(1, dark));
  return {
    ...style,
    sources: {
      ...style.sources,
      // Địa hình 3D dùng nguồn riêng với lớp tô màu, theo khuyến nghị của MapLibre.
      dem,
      'dem-mau': dem,
      [ROUTE_SOURCE]: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        attribution: 'Đường đi: OSRM, © OpenStreetMap',
      },
    },
    sky: {
      'sky-color': dark ? '#1E2B33' : '#9CC4CF',
      'horizon-color': dark ? '#33403C' : '#F6EFEC',
      'fog-color': dark ? '#2C352F' : '#DCE6D2',
      'sky-horizon-blend': 0.6,
      'horizon-fog-blend': 0.7,
      'fog-ground-blend': 0.6,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 10, 1, 12, 0],
    },
    layers: layers as unknown as LayerSpecification[],
  };
}

/** Đổi sáng tối trên bản đồ đang mở: chỉ sửa màu khác nhau, giữ đường đi, độ mờ, địa hình và khung nhìn. */
export function recolor(map: MLMap, style: StyleSpecification, dark: boolean): void {
  const from = applyTheme(style, !dark);
  const to = applyTheme(style, dark);
  const before = new Map(from.layers.map((l) => [l.id, (l.paint ?? {}) as Record<string, unknown>]));
  for (const { id, paint } of to.layers) {
    for (const [key, value] of Object.entries(paint ?? {})) {
      if (JSON.stringify(value) !== JSON.stringify(before.get(id)?.[key])) map.setPaintProperty(id, key as never, value as never);
    }
  }
  if (to.sky) map.setSky(to.sky);
}
