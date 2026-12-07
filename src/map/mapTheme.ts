import type { StyleSpecification } from 'maplibre-gl';

/** Bảng màu: đất đỏ bazan, xanh cà phê, kem. */
export const PALETTE = {
  kem: '#f1e6cd',
  kemSang: '#f8f0dd',
  dat: '#e3cfa8',
  bazan: '#8c3b21',
  bazanSang: '#d98a5c',
  caPhe: '#2f4538',
  rung: '#b4c196',
  co: '#d3d9a8',
  nuoc: '#8db5a9',
  chu: '#6b4a38',
} as const;

type Paint = Record<string, unknown>;
type AnyLayer = { id: string; type: string; paint?: Paint; layout?: Record<string, unknown> };

function paintFor(layer: AnyLayer): { paint?: Paint; hide?: boolean } {
  const { id, type } = layer;
  if (id === 'background') return { paint: { 'background-color': PALETTE.kem } };
  if (id === 'natural_earth') return { hide: true };
  if (type === 'symbol') {
    if (id.startsWith('poi_') || id.includes('shield') || id.includes('one_way')) return { hide: true };
    return {
      paint: {
        'text-color': id.startsWith('water') || id.startsWith('waterway') ? '#3f7467' : PALETTE.chu,
        'text-halo-color': PALETTE.kemSang,
        'text-halo-width': 1.2,
        'text-opacity': id.startsWith('highway') ? 0.7 : 0.9,
      },
    };
  }
  if (id === 'building-3d' || id === 'building') {
    return type === 'fill-extrusion'
      ? { paint: { 'fill-extrusion-color': '#d9c3a0', 'fill-extrusion-opacity': 0.55 } }
      : { paint: { 'fill-color': '#dcc7a3', 'fill-outline-color': '#cdb48c' } };
  }
  if (type === 'fill') {
    if (id === 'water') return { paint: { 'fill-color': PALETTE.nuoc } };
    if (id.startsWith('park')) return { paint: { 'fill-color': PALETTE.rung, 'fill-opacity': 0.6 } };
    if (id === 'landcover_wood') return { paint: { 'fill-color': PALETTE.rung, 'fill-opacity': 0.7 } };
    if (id === 'landcover_grass') return { paint: { 'fill-color': PALETTE.co, 'fill-opacity': 0.8 } };
    if (id === 'landuse_residential') return { paint: { 'fill-color': PALETTE.dat } };
    if (id === 'landcover_wetland') return { paint: { 'fill-color': '#b9cdb0' } };
    if (id === 'landcover_sand') return { paint: { 'fill-color': '#e8d8b4' } };
    if (id.startsWith('landuse')) return { paint: { 'fill-color': '#e6d5b2' } };
    return { paint: { 'fill-color': '#e6d5b2' } };
  }
  if (type === 'line') {
    if (id.startsWith('waterway')) return { paint: { 'line-color': '#78a89b' } };
    if (id.startsWith('boundary')) return { paint: { 'line-color': '#a8805f', 'line-opacity': 0.6 } };
    if (id.includes('rail')) return { paint: { 'line-color': '#b69a78', 'line-opacity': 0.6 } };
    if (id.includes('casing')) return { paint: { 'line-color': '#c9a77c' } };
    if (id.includes('motorway')) return { paint: { 'line-color': PALETTE.bazanSang } };
    if (id.includes('trunk') || id.includes('secondary')) return { paint: { 'line-color': '#eab98a' } };
    if (id.includes('path') || id.includes('service')) return { paint: { 'line-color': '#f3e7cc' } };
    if (id === 'park_outline') return { paint: { 'line-color': '#9fb07f', 'line-opacity': 0.5 } };
    return { paint: { 'line-color': '#f8efd8' } };
  }
  return {};
}

/** Đổi màu style OpenFreeMap liberty sang theme cao nguyên (không đổi nguồn dữ liệu). */
export function applyTheme(style: StyleSpecification): StyleSpecification {
  const layers = (style.layers as unknown as AnyLayer[]).map((layer) => {
    const { paint, hide } = paintFor(layer);
    if (!paint && !hide) return layer;
    return {
      ...layer,
      paint: { ...(layer.paint ?? {}), ...(paint ?? {}) },
      ...(hide ? { layout: { ...(layer.layout ?? {}), visibility: 'none' } } : layer.layout ? { layout: layer.layout } : {}),
    };
  });
  return { ...style, layers: layers as unknown as StyleSpecification['layers'] };
}
