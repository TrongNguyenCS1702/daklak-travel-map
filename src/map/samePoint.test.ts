// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { Place } from '../data/types';
import { clusterView } from './camera';
import { buildPins } from './clusters';

// Hai quán cùng một toạ độ gần đúng: bấm cụm phải tới được mức tách ra hai cột bấm được.
const twin = (id: string): Place =>
  ({ id, name: id, category: 'an-uong', tier: 'them', cluster: 'trung-tam', lngLat: [108.05, 12.69] }) as Place;

describe('two places on the same spot', () => {
  it('can each be opened after tapping their cluster', () => {
    const host = document.createElement('div');
    const places = [twin('a'), twin('b')];
    const view = clusterView(host, places.map((p) => p.lngLat), { top: 0, bottom: 0 }, 10);
    const pins = buildPins({
      places, stops: [], mode: 'kham-pha', activeDay: null, zoom: view.zoom, selectedId: null, focusedId: null,
      project: () => ({ x: 500, y: 400 }), size: { width: 1000, height: 800 }, drive: () => 5,
    });
    expect(pins.map((p) => p.ids)).toEqual([['a'], ['b']]);
    expect(Math.abs(pins[0].offsetX - pins[1].offsetX)).toBeGreaterThanOrEqual(40);
  });
});
