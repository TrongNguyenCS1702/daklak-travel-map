/**
 * Đổi style OpenFreeMap liberty sang bản đồ địa hình của thiết kế (mục 3): màu theo độ cao, bóng núi,
 * thành phố là mảng đất đỏ, đường đi trong ngày nằm giữa đường xá và nhãn.
 */
import type { LayerSpecification, SourceSpecification, StyleSpecification } from 'maplibre-gl';
import type { Day } from './clusters';

export const TERRARIUM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

export const COLORS = {
  nen: '#CEDAAC',
  nuoc: '#5BA6C2',
  chuNuoc: '#0B384C',
  dan: '#DDA78E',
  rung: '#7CA885',
  duong: '#FFFDF6',
  vien: '#A9B79B',
  muc: '#2A1D18',
  muc2: '#5F534C',
} as const;

export const DAY_COLORS: Record<Day, string> = { 1: '#A63A1B', 2: '#3447A8', 3: '#E9AE1C' };

/** Màu theo đất thật tháng 1: rừng khộp ngả vàng rơm, cao nguyên xanh nhạt, núi lam đậm, đỉnh phủ sương. */
export const ELEVATION_STOPS: [number, string][] = [
  // Mốc 350 tới 700 đậm hơn bản thiết kế một nấc: trên tile thật cao nguyên bị phẳng.
  [150, '#EBDFA9'], [250, '#E5DCA8'], [350, '#DCDBA8'], [450, '#CCD9A6'], [550, '#B9CF9C'], [700, '#A3C292'],
  [900, '#97BA8E'], [1200, '#7CA885'], [1600, '#63957F'], [2000, '#5E8D86'], [2400, '#C4D6D3'],
];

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

function themeLayer(layer: Layer): Layer {
  const { id, type } = layer;
  if (HIDE.test(id)) return hidden(layer);
  if (id === 'background') return painted(layer, { 'background-color': COLORS.nen });
  if (type === 'symbol') {
    const water = id.startsWith('water');
    const themed = painted(layer, {
      'text-color': water ? COLORS.chuNuoc : COLORS.muc,
      'text-halo-color': water ? '#FFFFFF' : 'rgba(255, 255, 255, 0.8)',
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
  if (id === 'water') return painted(layer, { 'fill-color': COLORS.nuoc });
  if (id.startsWith('waterway')) return painted(layer, { 'line-color': COLORS.nuoc });
  if (id === 'park' || id === 'landcover_wood') return painted(layer, { 'fill-color': COLORS.rung, 'fill-opacity': 0.18 });
  if (id === 'landuse_residential') return painted(layer, { 'fill-color': COLORS.dan, 'fill-opacity': 0.7 });
  if (id === 'building') return painted(layer, { 'fill-color': '#D29A80', 'fill-outline-color': '#C58C73' });
  if (id.startsWith('aeroway')) return painted(layer, type === 'fill' ? { 'fill-color': '#D9DDC6' } : { 'line-color': '#F1F0E2' });
  if (id.startsWith('boundary')) return painted(layer, { 'line-color': COLORS.muc2, 'line-opacity': 0.35 });
  if (type === 'line') {
    const color = id.includes('casing') ? COLORS.vien : id.includes('path') ? COLORS.vien : COLORS.duong;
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

const relief: Layer[] = [
  {
    id: 'do-cao',
    type: 'color-relief',
    source: 'dem-mau',
    paint: {
      'color-relief-opacity': 1,
      'color-relief-color': ['interpolate', ['linear'], ['elevation'], ...ELEVATION_STOPS.flat()],
    },
  } as Layer,
  {
    id: 'bong-nui',
    type: 'hillshade',
    source: 'dem-mau',
    paint: {
      'hillshade-exaggeration': 0.45,
      'hillshade-shadow-color': '#1F4740',
      'hillshade-highlight-color': '#FFFDF0',
      'hillshade-accent-color': '#3C6B5E',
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

function routeLayers(day: Day): Layer[] {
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
    make(casingId, false, s.casingColor, s.casing, s.casingDash),
    make(lineId, false, DAY_COLORS[day], s.line, s.dash),
    // Chưa có đường thật: nét đứt mảnh, không giả làm đường xe chạy.
    make(straightId, true, day === 3 ? '#8A6410' : DAY_COLORS[day], 2, [2, 2]),
  ];
}

export function applyTheme(style: StyleSpecification): StyleSpecification {
  const themed = (style.layers as unknown as Layer[]).map(themeLayer);
  const layers = [...themed, ...relief].sort((a, b) => {
    const order = (l: Layer) => (l.id === 'do-cao' ? 1 : l.id === 'bong-nui' ? 2 : rank(l));
    return order(a) - order(b);
  });
  const firstLabel = layers.findIndex((l) => l.type === 'symbol');
  layers.splice(firstLabel < 0 ? layers.length : firstLabel, 0, ...routeLayers(3), ...routeLayers(2), ...routeLayers(1));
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
      'sky-color': '#9CC4CF',
      'horizon-color': '#EDF2EE',
      'fog-color': '#DCE6D2',
      'sky-horizon-blend': 0.6,
      'horizon-fog-blend': 0.7,
      'fog-ground-blend': 0.6,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 10, 1, 12, 0],
    },
    layers: layers as unknown as LayerSpecification[],
  };
}
