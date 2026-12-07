import { describe, it, expect } from 'vitest';
import type { StyleSpecification } from 'maplibre-gl';
import { applyTheme } from './mapTheme';

describe('applyTheme', () => {
  it('never writes layout: undefined (MapLibre rejects it)', () => {
    const style = {
      version: 8,
      sources: {},
      layers: [
        { id: 'background', type: 'background', paint: { 'background-color': '#fff' } },
        { id: 'water', type: 'fill', source: 'openmaptiles', 'source-layer': 'water', paint: { 'fill-color': '#00f' } },
        { id: 'road_minor', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', paint: { 'line-color': '#000' } },
      ],
    } as unknown as StyleSpecification;
    for (const l of applyTheme(style).layers) {
      if ('layout' in l) expect((l as { layout?: unknown }).layout).toBeDefined();
    }
  });
});
