import { describe, expect, it, vi } from 'vitest';
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import type { StyleSpecification } from 'maplibre-gl';
import { applyTheme, COLORS, DAY_COLORS, ELEVATION_STOPS, ELEVATION_STOPS_DARK, recolor } from './mapTheme';

const fill = (id: string, extra: object = {}) => ({ id, type: 'fill', source: 'om', 'source-layer': 'x', ...extra });
const line = (id: string, extra: object = {}) => ({ id, type: 'line', source: 'om', 'source-layer': 'x', ...extra });
const symbol = (id: string, extra: object = {}) => ({
  id, type: 'symbol', source: 'om', 'source-layer': 'x', layout: { 'text-field': ['get', 'name:nonlatin'] }, ...extra,
});
const base = {
  version: 8,
  glyphs: 'https://x/{fontstack}/{range}.pbf',
  sources: { om: { type: 'vector', url: 'https://x' }, ne: { type: 'raster', url: 'https://x' } },
  layers: [
    { id: 'background', type: 'background' },
    { id: 'natural_earth', type: 'raster', source: 'ne' },
    fill('landuse_residential'),
    fill('landcover_wood'),
    fill('landcover_grass'),
    fill('water'),
    line('road_minor_casing'),
    line('road_minor'),
    line('road_trunk_primary_casing'),
    line('road_trunk_primary'),
    symbol('poi_r1'),
    symbol('water_name_point_label'),
    symbol('label_other', { minzoom: 8, filter: ['==', ['get', 'class'], 'hamlet'] }),
    symbol('label_village', { minzoom: 9 }),
    line('boundary_3'),
    symbol('label_town'),
  ],
} as unknown as StyleSpecification;
const out = applyTheme(base);
const ids = out.layers.map((l) => l.id);
const layer = (id: string) => out.layers.find((l) => l.id === id) as unknown as Record<string, any>;

describe('applyTheme', () => {
  it('produces a style MapLibre accepts and leaves the original alone', () => {
    expect(validateStyleMin(out as never)).toEqual([]);
    expect(base.layers).toHaveLength(16);
    expect(Object.keys(base.sources)).toEqual(['om', 'ne']);
  });

  it('stacks layers in the designed order', () => {
    const order = ['background', 'do-cao', 'bong-nui', 'landcover_wood', 'water', 'landuse_residential', 'road_minor', 'di-1', 'water_name_point_label'];
    expect(order.map((id) => ids.indexOf(id))).toEqual(order.map((id) => ids.indexOf(id)).sort((a, b) => a - b));
    expect(order.every((id) => ids.includes(id))).toBe(true);
  });

  it('colours the land by elevation and shades it', () => {
    expect(layer('background').paint['background-color']).toBe('#C3D3A0');
    expect(layer('do-cao').type).toBe('color-relief');
    expect(layer('do-cao').paint['color-relief-color'].slice(0, 5)).toEqual(['interpolate', ['linear'], ['elevation'], 150, '#EBD49C']);
    expect(layer('bong-nui').paint).toMatchObject({ 'hillshade-exaggeration': 0.45, 'hillshade-shadow-color': '#2B4438' });
  });

  it('paints water, town and roads, and drops covers that would hide the terrain', () => {
    expect(layer('water').paint['fill-color']).toBe(COLORS.nuoc);
    expect(layer('landuse_residential').paint).toMatchObject({ 'fill-color': '#D4866B', 'fill-opacity': 0.7 });
    expect(layer('road_trunk_primary').paint['line-color']).toBe('#FFFFFF');
    expect(layer('road_trunk_primary_casing').paint['line-color']).toBe('#A98F7C');
    expect(layer('road_minor').minzoom).toBe(11);
    expect(layer('landcover_grass').layout.visibility).toBe('none');
    expect(layer('natural_earth').layout.visibility).toBe('none');
    expect(layer('poi_r1').layout.visibility).toBe('none');
    expect(layer('boundary_3').layout.visibility).toBe('none');
  });

  it('labels places in Latin script only and holds hamlets back until zoom 12', () => {
    expect(layer('label_town').layout['text-field']).toEqual(['coalesce', ['get', 'name:vi'], ['get', 'name:latin']]);
    expect(layer('label_town').paint['text-color']).toBe(COLORS.muc);
    expect(layer('water_name_point_label').paint['text-color']).toBe('#08364B');
    expect(layer('label_other').minzoom).toBe(12);
    expect(JSON.stringify(layer('label_other').filter)).toContain('Tổ dân phố');
    expect(layer('label_village').minzoom).toBe(12);
    expect(layer('label_other').layout['text-transform']).toBe('none');
  });

  it('draws each day with its own line pattern', () => {
    expect(layer('di-1').paint['line-color']).toBe(DAY_COLORS[1]);
    expect(layer('di-1').paint['line-dasharray']).toBeUndefined();
    expect(layer('di-2').paint['line-dasharray']).toEqual([2.8, 1.4]);
    expect(layer('di-3').paint['line-dasharray'][0]).toBe(0);
    expect(layer('di-3-vien').paint['line-color']).toBe(COLORS.muc);
    expect(layer('di-1-thang').paint['line-width']).toBeLessThan(layer('di-1').paint['line-width']);
  });
});

describe('dark theme', () => {
  const dark = applyTheme(base, true);
  const paint = (id: string) => (dark.layers.find((l) => l.id === id) as unknown as Record<string, any>).paint;

  it('uses the night palette of the design', () => {
    expect(paint('background')['background-color']).toBe('#495841');
    expect(paint('water')['fill-color']).toBe('#3389AB');
    expect(paint('road_trunk_primary')['line-color']).toBe('#CDBFAE');
    expect(paint('di-1')['line-color']).toBe('#F27F57');
    expect(paint('di-3-vien')['line-color']).toBe('#1A100D');
    expect(dark.sky).toMatchObject({ 'sky-color': '#1E2B33', 'horizon-color': '#33403C', 'fog-color': '#2C352F' });
    expect(ELEVATION_STOPS_DARK[0]).toEqual([150, '#75583B']);
    expect(ELEVATION_STOPS[4]).toEqual([550, '#A5C892']);
  });
  it('is a valid style with the same layers in the same order', () => {
    expect(validateStyleMin(dark as never)).toEqual([]);
    expect(dark.layers.map((l) => l.id)).toEqual(ids);
  });

  it('recolours a live map without touching anything but colours', () => {
    const map = { setPaintProperty: vi.fn(), setSky: vi.fn() };
    recolor(map as never, base, true);
    const keys = map.setPaintProperty.mock.calls.map((c) => c[1] as string);
    expect(keys.length).toBeGreaterThan(8);
    expect(keys.every((k) => /color$/.test(k))).toBe(true);
    expect(map.setPaintProperty).toHaveBeenCalledWith('label_town', 'text-color', '#F8EFEA');
  });
});
