// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { StyleSpecification } from 'maplibre-gl';
import type { Category, Place } from '../data/types';

vi.mock('./webgl', () => ({ hasWebGL: () => false, prefersReducedMotion: () => true }));
vi.mock('maplibre-gl', () => ({ Map: vi.fn(), Marker: vi.fn(), NavigationControl: vi.fn() }));

import MapView from './MapView';
import { applyTheme, PALETTE } from './mapTheme';
import { markerState } from './markers';

const place = (over: Partial<Place>): Place => ({
  id: 'x',
  name: 'X',
  category: 'thien-nhien',
  tier: 'goi-y',
  cluster: 'trung-tam',
  lngLat: [108, 12.6],
  durationMin: 60,
  bestSlot: 'sang',
  why: 'w',
  tips: [],
  photos: [],
  sources: [],
  verifiedAt: '2026-12-01',
  ...over,
});

describe('MapView', () => {
  it('renders fallback when WebGL missing', () => {
    const onFallback = vi.fn();
    render(
      <MapView
        places={[]}
        visibleCategories={new Set<Category>()}
        showLocked={false}
        selectedId={null}
        onSelect={() => {}}
        onFallback={onFallback}
      />,
    );
    expect(onFallback).toHaveBeenCalledTimes(1);
  });
});

describe('applyTheme', () => {
  it('recolors land/water/road layers', () => {
    const style = {
      version: 8,
      sources: {},
      layers: [
        { id: 'background', type: 'background', paint: { 'background-color': '#fff' } },
        { id: 'water', type: 'fill', source: 's', paint: { 'fill-color': '#00f' } },
        { id: 'road_minor', type: 'line', source: 's', paint: { 'line-color': '#000' } },
        { id: 'poi_r1', type: 'symbol', source: 's' },
        { id: 'label_town', type: 'symbol', source: 's', paint: { 'text-color': '#000' } },
      ],
    } as unknown as StyleSpecification;
    const out = applyTheme(style);
    const byId = Object.fromEntries(out.layers.map((l) => [l.id, l as unknown as Record<string, any>]));
    expect(byId.background.paint['background-color']).toBe(PALETTE.kem);
    expect(byId.water.paint['fill-color']).toBe(PALETTE.nuoc);
    expect(byId.road_minor.paint['line-color']).not.toBe('#000');
    expect(byId.poi_r1.layout.visibility).toBe('none');
    expect(byId.label_town.paint['text-halo-color']).toBe(PALETTE.kemSang);
    expect(style.layers[1]).toMatchObject({ paint: { 'fill-color': '#00f' } }); // không đổi bản gốc
  });
});

describe('markers', () => {
  const all = new Set<Category>(['thien-nhien', 'an-uong']);
  it('hide categories not in visibleCategories', () => {
    expect(markerState(place({ category: 'ca-phe' }), all, false)).toBe('hidden');
    expect(markerState(place({ category: 'an-uong' }), all, false)).toBe('full');
  });
  it('fades lan-sau unless 3-day trip unlocks it', () => {
    const later = place({ tier: 'lan-sau', unlockAt3Days: true });
    expect(markerState(later, all, false)).toBe('faded');
    expect(markerState(later, all, true)).toBe('small');
    expect(markerState(place({ tier: 'lan-sau' }), all, true)).toBe('faded');
  });
});
