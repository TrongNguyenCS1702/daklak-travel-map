import { useEffect, useRef, useState } from 'react';
import type { Map as MLMap, StyleSpecification } from 'maplibre-gl';
import type { Place } from '../data/types';
import { BMT_ORIGIN } from '../data/types';
import { currentTheme, toggleTheme, useTheme } from '../lib/theme';
import Icon from '../ui/Icon';
import { homeView, PITCH_3D, type Covered } from './camera';
import type { Day, MapMode, Stop } from './clusters';
import { watchLoad, type LoadWatchdog } from './loadWatchdog';
import { applyTheme, ELEVATION_STOPS, ELEVATION_STOPS_DARK, recolor } from './mapTheme';
import './map.css';
import { remembered3d, useCamera } from './useCamera';
import { usePins } from './usePins';
import { useRouteLines } from './useRouteLines';
import { hasWebGL } from './webgl';

export type { Day, MapMode, Stop };
export const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
/** Chặn trôi lên Pleiku, Kon Tum. Phía nam để rộng: khi tấm kéo cao, tâm khung phải lùi xa về nam. */
const MAX_BOUNDS: [[number, number], [number, number]] = [[106.5, 9.8], [109.6, 13.7]];

export interface MapViewProps {
  /** Điểm đã lọc, được phép hiện. Ở Lịch trình phải gồm mọi điểm trong lịch. */
  places: Place[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onFallback: () => void;
  /** Điểm đã thả tim: luôn là cột mốc. */
  liked?: string[];
  /** Điểm chỉ hiện là chấm. */
  dots?: string[];
  /** Điểm đang được rê ở danh sách: nhấc cột mốc, không dời bản đồ. */
  hoveredId?: string | null;
  onHover?: (id: string | null) => void;
  /** Dời bản đồ tới điểm mà không mở (vuốt thẻ, bấm dòng lịch). */
  focusedId?: string | null;
  mode?: MapMode;
  /** Điểm trong lịch kèm ngày và số thứ tự, lấy từ `dayStops`. */
  stops?: Stop[];
  /** null: cả chuyến. */
  activeDay?: Day | null;
  /** Bấm cụm: bản đồ tự phóng tới, nơi gọi có thể lọc danh sách theo cụm. */
  onOpenCluster?: (ids: string[]) => void;
  /** Phần khung bản đồ đang bị giao diện che, px. */
  covered?: Covered;
  /** Người dùng tự kéo bản đồ. */
  onUserPan?: () => void;
}

/** Tên các nút của MapLibre. */
const LOCALE = {
  'AttributionControl.ToggleAttribution': 'Ẩn hiện ghi công bản đồ',
  'AttributionControl.MapFeedback': 'Góp ý về bản đồ',
  'Map.Title': 'Bản đồ',
  'Marker.Title': 'Điểm trên bản đồ',
  'NavigationControl.ZoomIn': 'Phóng to',
  'NavigationControl.ZoomOut': 'Thu nhỏ',
};

const NOTHING_COVERED: Covered = { top: 0, bottom: 0 };
const NO_STOPS: Stop[] = [];
const gradient = (stops: [number, string][]) => `linear-gradient(90deg, ${stops.map(
  ([m, color]) => `${color} ${Math.round(((m - 150) / (2400 - 150)) * 100)}%`,
).join(', ')})`;

export default function MapView(props: MapViewProps) {
  const {
    places, selectedId, hoveredId = null, focusedId = null, mode = 'kham-pha',
    stops = NO_STOPS, activeDay = null, covered = NOTHING_COVERED,
  } = props;
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const mlRef = useRef<typeof import('maplibre-gl') | null>(null);
  const [ready, setReady] = useState(false);
  const theme = useTheme();
  /** Style gốc và màu đang vẽ trên bản đồ. */
  const painted = useRef<{ style: StyleSpecification; theme: typeof theme } | null>(null);
  const scene = { places, stops, mode, activeDay, covered, liked: props.liked, dots: props.dots };
  const latest = useRef({ ...props, ...scene });
  latest.current = { ...props, ...scene };

  // Tạo bản đồ một lần; maplibre nạp bằng import() động để lần vẽ đầu nhanh.
  useEffect(() => {
    if (!hasWebGL()) {
      latest.current.onFallback();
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
      latest.current.onFallback();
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
        // MapLibre v6 tìm worker cạnh file module; sau khi Vite bundle thì phải chỉ rõ URL.
        if (typeof ml.setWorkerUrl === 'function') ml.setWorkerUrl(worker.default);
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
        const host = hostRef.current;
        if (cancelled || failed || !host) return;

        const first = homeView(host, latest.current, remembered3d() ? PITCH_3D : 0);
        painted.current = { style, theme: currentTheme() };
        const opts = {
          container: host,
          style: applyTheme(style, painted.current.theme === 'toi'),
          locale: LOCALE,
          ...first,
          maxPitch: 65,
          minZoom: 7.5,
          maxBounds: MAX_BOUNDS,
          // Không xoay: không có la bàn để xoay lại, điện thoại dễ xoay nhầm.
          dragRotate: false,
          pitchWithRotate: false,
          pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
          fadeDuration: 0,
          attributionControl: { compact: true },
          cancelPendingTileRequestsWhileZooming: true,
        };
        const m = new ml.Map(opts as unknown as ConstructorParameters<typeof ml.Map>[0]);
        map = m;
        mapRef.current = m;
        mlRef.current = ml;
        m.touchZoomRotate?.disableRotation();
        m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');

        // Mạng chập chờn làm vài tile lỗi là bình thường: ghi lại, không bỏ bản đồ.
        m.on('error', (e: { error?: unknown }) => console.warn('Lỗi bản đồ:', e.error));
        m.on('style.load', () => watchdog?.styleReady());
        m.on('load', () => {
          if (cancelled) return;
          watchdog?.stop();
          const dot = document.createElement('div');
          dot.className = 'goc';
          dot.title = BMT_ORIGIN.name;
          new ml.Marker({ element: dot }).setLngLat(BMT_ORIGIN.lngLat).addTo(m);
          // Ghi công bắt đầu ở dạng thu gọn, bấm (i) để xem.
          const credit = host.querySelector('.maplibregl-ctrl-attrib');
          credit?.classList.remove('maplibregl-compact-show');
          credit?.removeAttribute('open');
          setReady(true);
        });
        m.on('dragstart', () => latest.current.onUserPan?.());
        m.on('click', () => {
          if (latest.current.selectedId) latest.current.onSelect(null);
        });
      } catch {
        fail();
      }
    })();

    return () => {
      cancelled = true;
      watchdog?.stop();
      map?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const now = painted.current;
    if (!ready || !mapRef.current || !now || now.theme === theme) return;
    now.theme = theme;
    recolor(mapRef.current, now.style, theme === 'toi');
  }, [ready, theme]);

  const camera = useCamera({ ...scene, mapRef, hostRef, ready, selectedId, focusedId });
  usePins({
    ...scene, mapRef, hostRef, mlRef, ready, selectedId, focusedId, hoveredId,
    handlers: {
      onPick: (ids) => {
        if (ids.length === 1) return latest.current.onSelect(ids[0]);
        camera.openCluster(ids);
        latest.current.onOpenCluster?.(ids);
      },
      onHover: (id) => latest.current.onHover?.(id),
    },
  });
  useRouteLines(mapRef, ready, scene);

  const goHome = () => {
    camera.goHome();
    if (selectedId) props.onSelect(null);
  };

  return (
    <div className="mapview" style={{ '--che-duoi': `${covered.bottom}px` } as React.CSSProperties}>
      <div ref={hostRef} className="mapview__canvas" aria-label="Bản đồ vùng Buôn Ma Thuột" />
      <div aria-live="polite">{!ready && <div className="mapview__loading">Đang vẽ bản đồ…</div>}</div>
      <button type="button" className="home-btn" onClick={goHome} aria-label={`Toàn cảnh quanh ${BMT_ORIGIN.name}`}>
        <Icon name="toan-canh" size={22} />
      </button>
      <button type="button" className="ba-d" aria-pressed={camera.tilted} onClick={camera.toggle3d}>
        3D
      </button>
      <button type="button" className="nen-nut" onClick={toggleTheme} aria-label={theme === 'toi' ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}>
        <Icon name={theme === 'toi' ? 'mat-troi' : 'trang'} size={22} />
      </button>
      {/* Bảng màu độ cao chỉ có nghĩa khi đang nhìn nghiêng. */}
      {camera.tilted && (
        <div className="thang">
          Độ cao
          <span className="thang__dai" style={{ background: gradient(theme === 'toi' ? ELEVATION_STOPS_DARK : ELEVATION_STOPS) }} />
          <span className="thang__so">
            <span>150 m</span>
            <span>2.400 m</span>
          </span>
        </div>
      )}
    </div>
  );
}
