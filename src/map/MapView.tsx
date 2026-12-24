import { useEffect, useRef, useState } from 'react';
import type { Map as MLMap, Marker, StyleSpecification } from 'maplibre-gl';
import type { Category, Place } from '../data/types';
import { BMT_ORIGIN } from '../data/types';
import Icon from '../ui/Icon';
import { homeCamera, homePoints } from './homeCamera';
import { watchLoad, type LoadWatchdog } from './loadWatchdog';
import { applyTheme, PALETTE } from './mapTheme';
import { applyMarkerState, createMarkerElement, markerState } from './markers';
import './map.css';
import { hasWebGL, prefersReducedMotion } from './webgl';

export const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
export const TERRARIUM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
const ORBIT_MS = 8_000;

export interface MapViewProps {
  places: Place[];
  visibleCategories: Set<Category>;
  showLocked: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onFallback: () => void;
  /** Phần khung bản đồ đang bị giao diện che, px. */
  covered?: { top: number; bottom: number };
  /** Người dùng tự kéo bản đồ. */
  onUserPan?: () => void;
}

const NOTHING_COVERED = { top: 0, bottom: 0 };

/** Camera mặc định theo kích thước khung bản đồ và phần đang bị che. */
function homeView(host: HTMLElement, places: Place[], covered: { top: number; bottom: number }) {
  const size = { width: host.clientWidth || window.innerWidth, height: host.clientHeight || window.innerHeight };
  // Toạ độ điểm là chân pin: chừa thêm chiều cao pin phía trên và nửa bề ngang hai bên.
  const insets = {
    top: covered.top + 68,
    bottom: covered.bottom + 40,
    left: 28,
    right: 28,
  };
  // padding 0: xoá phần đệm còn lại từ lần bay tới một điểm.
  return { ...homeCamera(homePoints(places), size, insets), bearing: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 } };
}

/** Sau khi bay tới nơi thì xoay chậm quanh điểm, dừng hẳn sau ORBIT_MS. Trả về hàm huỷ. */
function orbitAfterFlight(map: MLMap): () => void {
  let frame: number | null = null;
  const begin = () => {
    const start = performance.now();
    let last = start;
    const tick = (now: number) => {
      if (now - start >= ORBIT_MS) return;
      map.setBearing(map.getBearing() + (now - last) * 0.004); // ~4°/giây
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };
  map.once('moveend', begin);
  return () => {
    map.off('moveend', begin);
    if (frame !== null) cancelAnimationFrame(frame);
  };
}

export default function MapView({
  places,
  visibleCategories,
  showLocked,
  selectedId,
  onSelect,
  onFallback,
  covered = NOTHING_COVERED,
  onUserPan,
}: MapViewProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const markersRef = useRef<Map<string, { marker: Marker; el: HTMLButtonElement }>>(new Map());
  const cancelOrbitRef = useRef<() => void>(() => {});
  const [ready, setReady] = useState(false);
  const cb = useRef({ onSelect, onFallback, onUserPan, places, covered });
  cb.current = { onSelect, onFallback, onUserPan, places, covered };
  /** Người dùng đã tự chỉnh khung nhìn: đổi mức tấm kéo không kéo bản đồ về toàn cảnh nữa. */
  const moved = useRef(false);

  const stopOrbit = () => cancelOrbitRef.current();

  // Tạo bản đồ một lần; maplibre nạp bằng import() động để lần vẽ đầu nhanh.
  useEffect(() => {
    if (!hasWebGL()) {
      cb.current.onFallback();
      return;
    }
    let cancelled = false;
    let map: MLMap | null = null;
    let failed = false;
    let watchdog: LoadWatchdog | undefined;
    const fail = () => {
      if (failed || cancelled) return;
      failed = true;
      watchdog?.stop();
      cb.current.onFallback();
    };
    // Chỉ bỏ cuộc khi không dựng nổi bản đồ; lỗi tile lẻ không tính.
    watchdog = watchLoad(fail);

    (async () => {
      try {
        const [ml, worker] = await Promise.all([
          import('maplibre-gl'),
          import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'),
          import('maplibre-gl/dist/maplibre-gl.css'),
        ]);
        const maplibregl = ml;
        // MapLibre v6 tìm worker cạnh file module; sau khi Vite bundle thì phải chỉ rõ URL.
        if (typeof maplibregl.setWorkerUrl === 'function') maplibregl.setWorkerUrl(worker.default);
        const fetchStyle = async (): Promise<StyleSpecification> => {
          const res = await fetch(STYLE_URL);
          if (!res.ok) throw new Error(`style ${res.status}`);
          return (await res.json()) as StyleSpecification;
        };
        let style: StyleSpecification;
        try {
          style = await fetchStyle();
        } catch {
          style = await fetchStyle(); // thử lại một lần
        }
        if (cancelled || failed || !hostRef.current) return;

        const reduced = prefersReducedMotion();
        const host = hostRef.current;
        const home = () => homeView(host, cb.current.places, cb.current.covered);
        const first = home();
        const opts = {
          container: host,
          style: applyTheme(style),
          center: first.center,
          // Không giảm chuyển động: bắt đầu xa rồi bay vào.
          zoom: reduced ? first.zoom : first.zoom - 2,
          pitch: first.pitch,
          maxPitch: 75,
          pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
          fadeDuration: 0,
          attributionControl: { compact: true },
          cancelPendingTileRequestsWhileZooming: true,
        };
        const m = new maplibregl.Map(opts as ConstructorParameters<typeof maplibregl.Map>[0]);
        map = m;
        mapRef.current = m;
        m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

        // Mạng chập chờn làm vài tile lỗi là bình thường: ghi lại, không bỏ bản đồ.
        m.on('error', (e: { error?: unknown }) => console.warn('Lỗi bản đồ:', e.error));

        m.on('style.load', () => watchdog?.styleReady());

        m.on('load', () => {
          if (cancelled) return;
          m.addSource('dem', {
            type: 'raster-dem',
            tiles: [TERRARIUM_URL],
            encoding: 'terrarium',
            tileSize: 256,
            maxzoom: 15,
            attribution: 'Terrain: Mapzen / AWS Terrain Tiles',
          });
          m.addSource('dem-hs', { type: 'raster-dem', tiles: [TERRARIUM_URL], encoding: 'terrarium', tileSize: 256, maxzoom: 15 });
          const firstRoad = m.getStyle().layers.find((l) => /^(tunnel_|road_)/.test(l.id))?.id;
          m.addLayer(
            {
              id: 'hillshade',
              type: 'hillshade',
              source: 'dem-hs',
              paint: {
                'hillshade-exaggeration': 0.55,
                'hillshade-shadow-color': '#5a2d1c',
                'hillshade-highlight-color': '#fff6e0',
                'hillshade-accent-color': '#7a4a2e',
                'hillshade-illumination-direction': 315,
              },
            },
            firstRoad,
          );
          m.setTerrain({ source: 'dem', exaggeration: 1.4 });
          m.setSky({
            'sky-color': '#9cc4cf',
            'horizon-color': PALETTE.kemSang,
            'fog-color': '#efe0c0',
            'sky-horizon-blend': 0.6,
            'horizon-fog-blend': 0.7,
            'fog-ground-blend': 0.25,
            'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 10, 1, 12, 0],
          });
          // Tắt terrain khi zoom xa để nhẹ máy.
          m.on('zoomend', () => {
                        const wantTerrain = m.getZoom() >= 8;
            const has = !!m.getTerrain();
            if (wantTerrain && !has) m.setTerrain({ source: 'dem', exaggeration: 1.4 });
            if (!wantTerrain && has) m.setTerrain(null);
          });

          watchdog?.stop();
          if (reduced) {
            m.jumpTo(home());
          } else {
            // Bay vào lúc mở lần đầu; chạm là bỏ qua.
            const skip = () => {
              m.stop();
              m.jumpTo(home());
            };
            const el = m.getCanvasContainer();
            el.addEventListener('touchstart', skip, { once: true, passive: true });
            el.addEventListener('mousedown', skip, { once: true });
            m.flyTo({ ...home(), duration: 2800, essential: false });
            m.once('moveend', () => {
              el.removeEventListener('touchstart', skip);
              el.removeEventListener('mousedown', skip);
            });
          }
          setReady(true);
        });

        const interrupt = () => {
          moved.current = true;
          stopOrbit();
        };
        m.on('dragstart', () => cb.current.onUserPan?.());
        for (const ev of ['mousedown', 'touchstart', 'wheel', 'dragstart'] as const) m.on(ev, interrupt);
        m.on('click', () => cb.current.onSelect(null));
      } catch {
        fail();
      }
    })();

    return () => {
      cancelled = true;
      watchdog?.stop();
      stopOrbit();
      for (const { marker } of markersRef.current.values()) marker.remove();
      markersRef.current.clear();
      map?.remove();
      mapRef.current = null;
    };
  }, []);

  // Tạo marker khi danh sách điểm hoặc bản đồ sẵn sàng.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    let cancelled = false;
    (async () => {
      const ml = await import('maplibre-gl');
      const maplibregl = ml;
      if (cancelled) return;
      const current = markersRef.current;
      const ids = new Set(places.map((p) => p.id));
      for (const [id, entry] of current) {
        if (!ids.has(id)) {
          entry.marker.remove();
          current.delete(id);
        }
      }
      for (const p of places) {
        if (current.has(p.id)) continue;
        const el = createMarkerElement(p, (id) => cb.current.onSelect(id));
        const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(p.lngLat).addTo(map);
        current.set(p.id, { marker, el });
      }
      for (const p of places) {
        const entry = current.get(p.id);
        if (entry) applyMarkerState(entry.el, markerState(p, visibleCategories, showLocked), p.id === selectedId);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, places, visibleCategories, showLocked, selectedId]);

  // Chọn điểm: bay tới, pitch 60, xoay chậm quanh điểm.
  useEffect(() => {
    const map = mapRef.current;
    stopOrbit();
    if (!ready || !map || !selectedId) return;
    const place = places.find((p) => p.id === selectedId);
    if (!place) return;
    const reduced = prefersReducedMotion();
    const { top, bottom } = cb.current.covered;
    // Tấm chi tiết che hơn nửa màn thì vẫn phải chừa chỗ cho điểm.
    const height = hostRef.current?.clientHeight || window.innerHeight;
    const padding = { top: top + 60, bottom: Math.min(bottom + 20, Math.round(height * 0.6)), left: 20, right: 20 };
    map.flyTo({
      center: place.lngLat,
      zoom: Math.max(map.getZoom(), 13.2),
      pitch: 60,
      bearing: map.getBearing(),
      padding,
      duration: reduced ? 0 : 1800,
      essential: false,
    });
    if (reduced) return;
    cancelOrbitRef.current = orbitAfterFlight(map);
    return () => stopOrbit();
  }, [ready, selectedId, places]);

  // Tấm kéo đổi mức: tính lại phần bị che, không phá khung nhìn người dùng đã chọn.
  useEffect(() => {
    const map = mapRef.current;
    const host = hostRef.current;
    if (!ready || !map || !host) return;
    if (selectedId || moved.current) return;
    map.easeTo({ ...homeView(host, cb.current.places, cb.current.covered), duration: prefersReducedMotion() ? 0 : 260 });
  }, [ready, covered.top, covered.bottom]);

  const goHome = () => {
    const map = mapRef.current;
    const host = hostRef.current;
    if (!map || !host) return;
    stopOrbit();
    moved.current = false;
    onSelect(null);
    map.flyTo({ ...homeView(host, places, covered), duration: prefersReducedMotion() ? 0 : 1400 });
  };

  return (
    <div className="mapview">
      <div ref={hostRef} className="mapview__canvas" aria-label="Bản đồ 3D vùng Buôn Ma Thuột" />
      <div aria-live="polite">{!ready && <div className="mapview__loading">Đang vẽ bản đồ…</div>}</div>
      <button type="button" className="home-btn" onClick={goHome} aria-label={`Toàn cảnh quanh ${BMT_ORIGIN.name}`}>
        <Icon name="toan-canh" size={22} />
      </button>
    </div>
  );
}
