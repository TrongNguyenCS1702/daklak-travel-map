import { useEffect, useRef, useState } from 'react';
import type { Map as MLMap, Marker, StyleSpecification } from 'maplibre-gl';
import type { Category, Place } from '../data/types';
import { BMT_ORIGIN } from '../data/types';
import { applyTheme, PALETTE } from './mapTheme';
import { applyMarkerState, createMarkerElement, markerState } from './markers';
import './map.css';
import { hasWebGL, prefersReducedMotion } from './webgl';

export const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
export const TERRARIUM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
/** Khung ôm các cụm quanh BMT: trung tâm, Serepôk, Buôn Đôn, hồ Lắk. */
const HOME_BOUNDS: [[number, number], [number, number]] = [
  [107.72, 12.36],
  [108.4, 12.98],
];
const HOME_PITCH = 55;
const ERROR_LIMIT = 4;

export interface MapViewProps {
  places: Place[];
  visibleCategories: Set<Category>;
  showLocked: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onFallback: () => void;
}

function homeOptions() {
  const narrow = window.innerWidth < 900;
  return {
    pitch: HOME_PITCH,
    bearing: 0,
    padding: narrow ? { top: 120, bottom: 90, left: 10, right: 10 } : 60,
  };
}

export default function MapView({
  places,
  visibleCategories,
  showLocked,
  selectedId,
  onSelect,
  onFallback,
}: MapViewProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const markersRef = useRef<Map<string, { marker: Marker; el: HTMLButtonElement }>>(new Map());
  const orbitRef = useRef<number | null>(null);
  const [ready, setReady] = useState(false);
  const cb = useRef({ onSelect, onFallback });
  cb.current = { onSelect, onFallback };

  const stopOrbit = () => {
    if (orbitRef.current !== null) cancelAnimationFrame(orbitRef.current);
    orbitRef.current = null;
  };

  // Tạo bản đồ một lần; maplibre nạp bằng import() động để lần vẽ đầu nhanh.
  useEffect(() => {
    if (!hasWebGL()) {
      cb.current.onFallback();
      return;
    }
    let cancelled = false;
    let map: MLMap | null = null;
    let failed = false;
    const fail = () => {
      if (failed || cancelled) return;
      failed = true;
      cb.current.onFallback();
    };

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
        if (cancelled || !hostRef.current) return;

        const reduced = prefersReducedMotion();
        const opts = {
          container: hostRef.current,
          style: applyTheme(style),
          center: [108.05, 12.66] as [number, number],
          zoom: reduced ? 8.6 : 6.6,
          pitch: reduced ? HOME_PITCH : 0,
          maxPitch: 75,
          pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
          fadeDuration: 0,
          attributionControl: { compact: true },
          cancelPendingTileRequestsWhileZooming: true,
        };
        const m = new maplibregl.Map(opts as ConstructorParameters<typeof maplibregl.Map>[0]);
        map = m;
        mapRef.current = m;
        m.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }), 'top-right');

        let errors = 0;
        m.on('error', (e: { sourceId?: string; error?: unknown }) => {
          if (!e.sourceId || e.sourceId === 'dem' || e.sourceId === 'dem-hs' || e.sourceId === 'openmaptiles') {
            errors += 1;
            if (errors >= ERROR_LIMIT) fail();
          }
        });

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

          if (reduced) {
            m.fitBounds(HOME_BOUNDS, { ...homeOptions(), duration: 0 });
          } else {
            // Bay vào lúc mở lần đầu; chạm là bỏ qua.
            const skip = () => {
              m.stop();
              m.fitBounds(HOME_BOUNDS, { ...homeOptions(), duration: 0 });
            };
            const el = m.getCanvasContainer();
            el.addEventListener('touchstart', skip, { once: true, passive: true });
            el.addEventListener('mousedown', skip, { once: true });
            m.fitBounds(HOME_BOUNDS, { ...homeOptions(), duration: 2800, essential: false });
            m.once('moveend', () => {
              el.removeEventListener('touchstart', skip);
              el.removeEventListener('mousedown', skip);
            });
          }
          setReady(true);
        });

        const interrupt = () => stopOrbit();
        for (const ev of ['mousedown', 'touchstart', 'wheel', 'dragstart'] as const) m.on(ev, interrupt);
        m.on('click', () => cb.current.onSelect(null));
      } catch {
        fail();
      }
    })();

    return () => {
      cancelled = true;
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
    const narrow = window.innerWidth < 900;
    const padding = narrow
      ? { top: 90, bottom: Math.round(window.innerHeight * 0.5), left: 10, right: 10 }
      : { top: 60, bottom: 60, left: 60, right: 60 };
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
    map.once('moveend', () => {
      let last = performance.now();
      const tick = (now: number) => {
        const dt = now - last;
        last = now;
        map.setBearing(map.getBearing() + dt * 0.004); // ~4°/giây
        orbitRef.current = requestAnimationFrame(tick);
      };
      orbitRef.current = requestAnimationFrame(tick);
    });
    return () => stopOrbit();
  }, [ready, selectedId, places]);

  const goHome = () => {
    const map = mapRef.current;
    if (!map) return;
    stopOrbit();
    onSelect(null);
    map.fitBounds(HOME_BOUNDS, { ...homeOptions(), duration: prefersReducedMotion() ? 0 : 1400 });
  };

  return (
    <div className="mapview">
      <div ref={hostRef} className="mapview__canvas" aria-label="Bản đồ 3D vùng Buôn Ma Thuột" />
      <button type="button" className="home-btn" onClick={goHome} aria-label={`Về ${BMT_ORIGIN.name}`}>
        <span aria-hidden="true">◎</span> Về BMT
      </button>
    </div>
  );
}
