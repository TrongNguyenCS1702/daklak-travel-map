// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Category, Place } from '../data/types';

type Handler = (e?: unknown) => void;

const fake = vi.hoisted(() => ({ maps: [] as any[] }));

vi.mock('./webgl', () => ({ hasWebGL: () => true, prefersReducedMotion: () => false }));
vi.mock('maplibre-gl', () => {
  class Map {
    handlers: Record<string, { fn: (e?: unknown) => void; once: boolean }[]> = {};
    bearing = 0;
    constructor() {
      fake.maps.push(this);
    }
    on(type: string, fn: Handler) {
      (this.handlers[type] ??= []).push({ fn, once: false });
    }
    once(type: string, fn: Handler) {
      (this.handlers[type] ??= []).push({ fn, once: true });
    }
    off(type: string, fn: Handler) {
      this.handlers[type] = (this.handlers[type] ?? []).filter((h) => h.fn !== fn);
    }
    fire(type: string, e?: unknown) {
      for (const h of [...(this.handlers[type] ?? [])]) {
        if (h.once) this.off(type, h.fn);
        h.fn(e);
      }
    }
    getBearing = () => this.bearing;
    setBearing = vi.fn((b: number) => {
      this.bearing = b;
    });
    getZoom = () => 9;
    getStyle = () => ({ layers: [] });
    getTerrain = () => null;
    getCanvasContainer = () => document.createElement('div');
    addControl() {}
    addSource() {}
    addLayer() {}
    setTerrain() {}
    setSky() {}
    flyTo = vi.fn();
    jumpTo = vi.fn();
    easeTo = vi.fn();
    stop() {}
    remove() {}
  }
  class Marker {
    setLngLat() {
      return this;
    }
    addTo() {
      return this;
    }
    remove() {}
  }
  return { Map, Marker, NavigationControl: class {}, setWorkerUrl: vi.fn() };
});
vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?url', () => ({ default: 'worker.js' }));
vi.mock('maplibre-gl/dist/maplibre-gl.css', () => ({}));

import MapView from './MapView';

const place = { id: 'x', name: 'X', category: 'thien-nhien', tier: 'goi-y', cluster: 'trung-tam', lngLat: [108, 12.6] } as Place;
const places = [place];
const visible = new Set<Category>(['thien-nhien']);
const style = { version: 8, sources: {}, layers: [] };

let frames: Map<number, FrameRequestCallback>;
let clock: number;
const onFallback = vi.fn();

const view = (selectedId: string | null) => (
  <MapView
    places={places}
    visibleCategories={visible}
    showLocked={false}
    selectedId={selectedId}
    onSelect={() => {}}
    onFallback={onFallback}
  />
);
const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const frame = (ms: number) => {
  clock += ms;
  const due = [...frames.values()];
  frames.clear();
  for (const fn of due) fn(clock);
};

async function mount(load = true) {
  const r = render(view(null));
  await vi.waitFor(() => expect(fake.maps).toHaveLength(1));
  const map = fake.maps[0];
  if (load) await act(async () => map.fire('load'));
  return { map, ...r };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  fake.maps.length = 0;
  onFallback.mockReset();
  frames = new Map();
  clock = 1000;
  let id = 0;
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => (frames.set(++id, fn), id));
  vi.stubGlobal('cancelAnimationFrame', (i: number) => frames.delete(i));
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => style })));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('loading and fallback', () => {
  it('shows "Đang vẽ bản đồ…" politely until the map is ready', async () => {
    const { map } = await mount(false);
    const text = screen.getByText('Đang vẽ bản đồ…');
    expect(text.closest('[aria-live="polite"]')).not.toBeNull();
    await act(async () => map.fire('load'));
    expect(screen.queryByText('Đang vẽ bản đồ…')).not.toBeInTheDocument();
  });

  it('ignores tile errors, however many', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { map } = await mount();
    for (let i = 0; i < 20; i++) map.fire('error', { sourceId: 'openmaptiles', error: new Error('tile') });
    for (let i = 0; i < 20; i++) map.fire('error', { error: new Error('tile') });
    await tick(30_000);
    expect(onFallback).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
  });

  it('retries the style once, then falls back', async () => {
    const fetch = vi.fn(async () => ({ ok: false, status: 503 }));
    vi.stubGlobal('fetch', fetch);
    render(view(null));
    await vi.waitFor(() => expect(onFallback).toHaveBeenCalledTimes(1));
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  const setHidden = (hidden: boolean) => vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden);

  it('falls back when the style is not ready after 20 seconds', async () => {
    await mount(false);
    await tick(19_000);
    expect(onFallback).not.toHaveBeenCalled();
    await tick(1_500);
    expect(onFallback).toHaveBeenCalledTimes(1);
  });

  it('gives tiles up to 60 seconds in total once the style is ready', async () => {
    const { map } = await mount(false);
    await tick(5_000);
    map.fire('style.load');
    await tick(54_000);
    expect(onFallback).not.toHaveBeenCalled();
    expect(screen.getByText('Đang vẽ bản đồ…')).toBeInTheDocument();
    await tick(1_500);
    expect(onFallback).toHaveBeenCalledTimes(1);
  });

  it('never falls back after the map has loaded', async () => {
    const { map } = await mount(false);
    map.fire('style.load');
    await act(async () => map.fire('load'));
    await tick(120_000);
    expect(onFallback).not.toHaveBeenCalled();
  });

  it('does not count time while the tab is hidden', async () => {
    setHidden(true);
    await mount(false);
    await tick(300_000);
    expect(onFallback).not.toHaveBeenCalled();
    setHidden(false);
    await tick(21_000);
    expect(onFallback).toHaveBeenCalledTimes(1);
  });
});

describe('orbit around the selected place', () => {
  const spinning = (map: any) => {
    const before = map.setBearing.mock.calls.length;
    frame(16);
    frame(16);
    return map.setBearing.mock.calls.length > before;
  };

  it('does not start after the card was closed mid-flight', async () => {
    const { map, rerender } = await mount();
    rerender(view('x'));
    rerender(view(null));
    map.fire('moveend');
    expect(spinning(map)).toBe(false);
  });

  it('does not start when the user grabs the map mid-flight', async () => {
    const { map, rerender } = await mount();
    rerender(view('x'));
    map.fire('mousedown');
    map.fire('moveend');
    expect(spinning(map)).toBe(false);
  });

  it('stops for good after 8 seconds', async () => {
    const { map, rerender } = await mount();
    rerender(view('x'));
    map.fire('moveend');
    expect(spinning(map)).toBe(true);
    for (let i = 0; i < 90; i++) frame(100);
    expect(frames.size).toBe(0);
    expect(spinning(map)).toBe(false);
  });
});

describe('covered area', () => {
  const at = (bottom: number) => (
    <MapView
      places={places}
      visibleCategories={visible}
      showLocked={false}
      selectedId={null}
      onSelect={() => {}}
      onFallback={onFallback}
      covered={{ top: 0, bottom }}
    />
  );

  it('refits the overview when the sheet settles elsewhere', async () => {
    const { map, rerender } = await mount();
    map.easeTo.mockClear();
    rerender(at(300));
    expect(map.easeTo).toHaveBeenCalledTimes(1);
  });

  it('leaves the view alone once the user has moved the map', async () => {
    const { map, rerender } = await mount();
    map.easeTo.mockClear();
    act(() => map.fire('dragstart'));
    rerender(at(76));
    expect(map.easeTo).not.toHaveBeenCalled();
  });
});
