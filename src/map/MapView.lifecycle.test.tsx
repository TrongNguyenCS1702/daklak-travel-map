// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Place } from '../data/types';

type Handler = (e?: unknown) => void;

const fake = vi.hoisted(() => ({ maps: [] as any[] }));

vi.mock('./webgl', () => ({ hasWebGL: () => true, prefersReducedMotion: () => false }));
vi.mock('maplibre-gl', () => {
  class Map {
    handlers: Record<string, { fn: (e?: unknown) => void; once: boolean }[]> = {};
    pitch = 0;
    zoom = 10;
    host: HTMLElement;
    source = { setData: vi.fn() };
    constructor(opts: { container: HTMLElement; pitch: number }) {
      this.pitch = opts.pitch;
      this.host = opts.container;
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
    getZoom = () => this.zoom;
    getPitch = () => this.pitch;
    getCenter = () => ({ lng: 108, lat: 12.6 });
    project = ([lng, lat]: [number, number]) => ({ x: (lng - 108) * 1000 + 300, y: (12.8 - lat) * 1000 + 100 });
    getSource = () => this.source;
    getStyle = () => ({ layers: [] });
    setPaintProperty = vi.fn();
    moveLayer = vi.fn();
    addControl() {}
    terrain: unknown = null;
    getTerrain = () => this.terrain;
    setTerrain = vi.fn((t: unknown) => {
      this.terrain = t;
    });
    easeTo = vi.fn((o: { pitch?: number; zoom?: number }) => {
      if (o.pitch !== undefined) this.pitch = o.pitch;
      if (o.zoom !== undefined) this.zoom = o.zoom;
    });
    remove = vi.fn();
  }
  class Marker {
    el: HTMLElement;
    constructor({ element }: { element: HTMLElement }) {
      this.el = element;
    }
    setLngLat() {
      return this;
    }
    setOffset() {
      return this;
    }
    addTo(map: Map) {
      map.host.append(this.el);
      return this;
    }
    remove() {
      this.el.remove();
    }
  }
  return { Map, Marker, NavigationControl: class {}, setWorkerUrl: vi.fn() };
});
vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?url', () => ({ default: 'worker.js' }));
vi.mock('maplibre-gl/dist/maplibre-gl.css', () => ({}));

import MapView, { type MapViewProps } from './MapView';

const place = (id: string, lng: number, lat: number) =>
  ({ id, name: id.toUpperCase(), category: 'thien-nhien', tier: 'goi-y', cluster: 'trung-tam', lngLat: [lng, lat] }) as Place;
const places = [place('x', 108, 12.6), place('y', 108.2, 12.5)];
const style = { version: 8, sources: {}, layers: [] };

const onFallback = vi.fn();
const onSelect = vi.fn();

const view = (props: Partial<MapViewProps> = {}) => (
  <MapView places={places} selectedId={null} onSelect={onSelect} onFallback={onFallback} {...props} />
);
const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);

async function mount(load = true) {
  const r = render(view());
  await vi.waitFor(() => expect(fake.maps).toHaveLength(1));
  const map = fake.maps[0];
  if (load) await act(async () => map.fire('load'));
  return { map, ...r };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  fake.maps.length = 0;
  onFallback.mockReset();
  onSelect.mockReset();
  sessionStorage.clear();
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
    render(view());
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

const lastMove = (map: any) => map.easeTo.mock.calls.at(-1)![0];
const button3d = () => screen.getByRole('button', { name: '3D' });

describe('opening a place', () => {
  it('tilts to 50 between zoom 12.5 and 13.5, without turning', async () => {
    const { map, rerender } = await mount();
    rerender(view({ selectedId: 'x' }));
    expect(lastMove(map)).toMatchObject({ center: [108, 12.6], pitch: 50, zoom: 12.5, bearing: 0 });
    map.zoom = 15;
    rerender(view({ selectedId: 'y' }));
    expect(lastMove(map).zoom).toBe(13.5);
  });

  it('returns flat to the overview after closing', async () => {
    const { map, rerender } = await mount();
    rerender(view({ selectedId: 'x' }));
    rerender(view());
    expect(lastMove(map).pitch).toBe(0);
    expect(lastMove(map).zoom).toBeLessThan(12);
  });

  it('returns to the framing the user had chosen', async () => {
    const { map, rerender } = await mount();
    act(() => map.fire('dragstart'));
    map.zoom = 11;
    rerender(view({ selectedId: 'x' }));
    rerender(view({ selectedId: 'y' }));
    rerender(view());
    expect(lastMove(map)).toMatchObject({ center: { lng: 108, lat: 12.6 }, zoom: 11, pitch: 0 });
  });
});

describe('height legend', () => {
  it('is only on screen while the map is tilted', async () => {
    const { map } = await mount();
    expect(screen.queryByText('Độ cao')).toBeNull();
    fireEvent.click(button3d());
    await act(async () => map.fire('moveend'));
    expect(screen.getByText('Độ cao')).toBeInTheDocument();
    fireEvent.click(button3d());
    await act(async () => map.fire('moveend'));
    expect(screen.queryByText('Độ cao')).toBeNull();
  });
});

describe('3D button', () => {
  it('toggles the tilt, says so, and remembers it for the session', async () => {
    const { map, unmount } = await mount();
    expect(button3d()).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(button3d());
    expect(lastMove(map).pitch).toBe(55);
    expect(button3d()).toHaveAttribute('aria-pressed', 'true');
    act(() => map.fire('moveend'));
    expect(map.setTerrain).toHaveBeenLastCalledWith({ source: 'dem', exaggeration: 1.4 });
    unmount();
    fake.maps.length = 0;
    await mount();
    expect(button3d()).toHaveAttribute('aria-pressed', 'true');
  });

  it('drops the terrain once flat again', async () => {
    const { map } = await mount();
    fireEvent.click(button3d());
    act(() => map.fire('moveend'));
    fireEvent.click(button3d());
    act(() => map.fire('moveend'));
    expect(map.setTerrain).toHaveBeenLastCalledWith(null);
  });
});

describe('pins on the map', () => {
  const pin = (name: string) => screen.getByRole('button', { name: new RegExp(name) });

  it('selects a single place and highlights the hovered one', async () => {
    const { rerender } = await mount();
    fireEvent.click(pin('^X$'));
    expect(onSelect).toHaveBeenCalledWith('x');
    rerender(view({ hoveredId: 'y' }));
    expect(pin('^Y$').classList.contains('pin--xem')).toBe(true);
    expect(pin('^X$').classList.contains('pin--xem')).toBe(false);
  });

  it('zooms into a cluster and reports its places instead of selecting', async () => {
    const onOpenCluster = vi.fn();
    const near = [place('p', 108, 12.6), place('q', 108.01, 12.6)];
    const { map, rerender } = await mount();
    rerender(view({ places: near, onOpenCluster }));
    fireEvent.click(pin('2 điểm'));
    expect(onSelect).not.toHaveBeenCalled();
    expect(onOpenCluster).toHaveBeenCalledWith(['p', 'q']);
    expect(lastMove(map).zoom).toBeGreaterThan(10);
  });

  it('pans to a focused place without opening it', async () => {
    const { map, rerender } = await mount();
    rerender(view({ focusedId: 'y' }));
    expect(lastMove(map)).toMatchObject({ center: [108.2, 12.5] });
    expect(lastMove(map).zoom).toBeUndefined();
  });
});

describe('plan mode', () => {
  const stops = [{ day: 1 as const, id: 'x', order: 1 }, { day: 2 as const, id: 'y', order: 1 }];

  it('loads the road lines, frames the active day and dims the others', async () => {
    const { map, rerender } = await mount();
    rerender(view({ mode: 'lich-trinh', stops, activeDay: 2 }));
    await vi.waitFor(() => expect(map.source.setData.mock.calls.at(-1)![0].features.length).toBeGreaterThan(0));
    expect(map.setPaintProperty).toHaveBeenCalledWith('di-1', 'line-opacity', 0.28);
    expect(map.setPaintProperty).toHaveBeenCalledWith('di-2', 'line-opacity', 1);
    expect(screen.queryByRole('button', { name: /X$/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Ngày 2, điểm 1: Y' })).toBeInTheDocument();
    expect(lastMove(map).pitch).toBe(0);
  });
});

describe('covered area', () => {
  const at = (bottom: number) => view({ covered: { top: 0, bottom } });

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

describe('dragging while a place is open', () => {
  const open = (bottom: number, id = 'x') => view({ selectedId: id, covered: { top: 0, bottom } });

  it('does not glide back when the sheet drops under the finger', async () => {
    const { map, rerender } = await mount();
    rerender(open(464));
    act(() => map.fire('dragstart'));
    map.easeTo.mockClear();
    rerender(open(132));
    expect(map.easeTo).not.toHaveBeenCalled();
    rerender(open(132, 'y'));
    expect(lastMove(map).center).toEqual([108.2, 12.5]);
    map.easeTo.mockClear();
    rerender(open(464, 'y'));
    expect(map.easeTo).toHaveBeenCalledTimes(1);
  });
});

describe('switching area with a place open', () => {
  const stops = [{ day: 1 as const, id: 'x', order: 1 }];
  const plan = { mode: 'lich-trinh' as const, stops };

  it('frames the day when the plan tab is tapped, not the old explore view', async () => {
    const { map, rerender } = await mount();
    act(() => map.fire('dragstart'));
    map.zoom = 11;
    rerender(view({ selectedId: 'y' }));
    rerender(view(plan));
    expect(lastMove(map).center).not.toEqual({ lng: 108, lat: 12.6 });
    expect(lastMove(map).zoom).not.toBe(11);
    // Đã ôm lại từ đầu nên đổi mức tấm kéo vẫn được căn lại.
    map.easeTo.mockClear();
    rerender(view({ ...plan, covered: { top: 0, bottom: 212 } }));
    expect(map.easeTo).toHaveBeenCalledTimes(1);
  });

  it('still restores the earlier view after a place opened from the plan is closed', async () => {
    const { map, rerender } = await mount();
    rerender(view(plan));
    act(() => map.fire('dragstart'));
    map.zoom = 11;
    rerender(view({ selectedId: 'x', stops }));
    rerender(view(plan));
    expect(lastMove(map)).toMatchObject({ center: { lng: 108, lat: 12.6 }, zoom: 11 });
  });

  it('keeps a cluster zoom when the list closes the open place for it', async () => {
    const near = [place('p', 108, 12.6), place('q', 108.01, 12.6), place('x', 108.5, 12.2)];
    const { map, rerender } = await mount();
    rerender(view({ places: near, selectedId: 'x' }));
    fireEvent.click(screen.getByRole('button', { name: /2 điểm/ }));
    map.easeTo.mockClear();
    rerender(view({ places: near }));
    expect(map.easeTo).not.toHaveBeenCalled();
  });
});

describe('keyboard', () => {
  it('moves focus into the opened cluster instead of dropping it', async () => {
    const near = [place('p', 108, 12.6), place('q', 108.01, 12.6)];
    const { map, rerender } = await mount();
    rerender(view({ places: near }));
    const cluster = screen.getByRole('button', { name: /2 điểm/ });
    cluster.focus();
    fireEvent.click(cluster);
    map.zoom = 16.5;
    act(() => map.fire('moveend'));
    expect(document.activeElement?.getAttribute('aria-label')).toBe('P');
  });
});

describe('cleanup', () => {
  it('removes the map, its pins and listeners on unmount', async () => {
    const { map, unmount } = await mount();
    expect(screen.getAllByRole('button', { name: /^[XY]$/ })).toHaveLength(2);
    unmount();
    expect(map.remove).toHaveBeenCalled();
    expect(document.querySelector('.pin')).toBeNull();
    for (const type of ['moveend', 'zoomstart', 'pitchstart']) expect(map.handlers[type] ?? []).toEqual([]);
  });

  it('draws nothing when the route chunk arrives after leaving the plan', async () => {
    const stops = [{ day: 1 as const, id: 'x', order: 1 }];
    const { map, rerender } = await mount();
    rerender(view({ mode: 'lich-trinh', stops }));
    rerender(view());
    await act(async () => {
      await import('../data/routeLines.json');
      await Promise.resolve();
    });
    expect(map.source.setData.mock.calls.every((c: any) => c[0].features.length === 0)).toBe(true);
  });
});

describe('attribution button', () => {
  it('has a 44px hit area around the 24px (i)', () => {
    const css = readFileSync('src/map/map.css', 'utf8');
    expect(css).toMatch(/\.maplibregl-ctrl-attrib-button::after\s*\{[^}]*inset:\s*-10px/);
  });
});
