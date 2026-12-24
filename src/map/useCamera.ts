/** Mọi chuyển động của camera sau khi bản đồ đã dựng: mở điểm, đóng, đổi ngày, đổi mức tấm kéo, nút 3D. */
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Map as MLMap } from 'maplibre-gl';
import { PLACES } from '../data/places';
import { clusterView, focusOffset, homeView, PITCH_3D, type Scene } from './camera';
import { prefersReducedMotion } from './webgl';

const KEY_3D = 'dl-3d';
const TERRAIN = { source: 'dem', exaggeration: 1.4 };

export function remembered3d(): boolean {
  try {
    return sessionStorage.getItem(KEY_3D) === '1';
  } catch {
    return false;
  }
}

interface Props extends Scene {
  mapRef: RefObject<MLMap | null>;
  hostRef: RefObject<HTMLDivElement | null>;
  ready: boolean;
  selectedId: string | null;
  focusedId: string | null;
}

export function useCamera(props: Props) {
  const { mapRef, hostRef, ready, selectedId, focusedId, mode, activeDay, stops, covered } = props;
  const latest = useRef(props);
  latest.current = props;
  const [tilted, setTilted] = useState(remembered3d);
  /** Người dùng đã tự chỉnh khung nhìn: đổi mức tấm kéo không kéo bản đồ về toàn cảnh nữa. */
  const moved = useRef(false);
  /** Khung nhìn trước khi mở điểm; null là đang ở toàn cảnh. */
  const saved = useRef<{ from: string; view: { center: ReturnType<MLMap['getCenter']>; zoom: number } | null } | null>(null);
  /** Ngón tay đã kéo bản đồ khi đang mở điểm: tấm kéo hạ xuống thì không được giật về điểm. */
  const dragged = useRef(false);
  /** Vừa phóng vào cụm khi đang mở điểm: đóng điểm thì giữ khung của cụm. */
  const keepOnClose = useRef(false);
  const planKey =
    mode === 'lich-trinh' ? `${activeDay}:${stops.map((s) => `${s.day}.${s.id}`).join()}` : mode;
  const prev = useRef({ selectedId: null as string | null, planKey, top: covered.top, bottom: covered.bottom });

  const move = (options: Parameters<MLMap['easeTo']>[0], duration: number) =>
    mapRef.current?.easeTo({ ...options, duration: prefersReducedMotion() ? 0 : duration, essential: false });
  const basePitch = () => (remembered3d() ? PITCH_3D : 0);
  const goOverview = (duration: number) => {
    const host = hostRef.current;
    if (host) move(homeView(host, latest.current, basePitch()), duration);
  };

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const mark = () => {
      moved.current = true;
    };
    const drag = () => {
      mark();
      if (latest.current.selectedId) dragged.current = true;
    };
    const markIfUser = (e?: { originalEvent?: unknown }) => {
      if (e?.originalEvent) mark();
    };
    // Địa hình 3D chỉ bật khi đang nghiêng: nhìn thẳng thì không thấy mà tốn máy.
    const settle = () => {
      const pitched = map.getPitch() > 10;
      setTilted(pitched);
      const wanted = pitched && map.getZoom() >= 8 && !prefersReducedMotion();
      // Chỉ đổi khi cần: đặt lại địa hình sau mỗi lần dời là dựng lại lưới vô ích.
      if (wanted !== !!map.getTerrain()) map.setTerrain(wanted ? TERRAIN : null);
    };
    map.on('dragstart', drag);
    map.on('zoomstart', markIfUser);
    map.on('pitchstart', markIfUser);
    map.on('moveend', settle);
    settle();
    return () => {
      map.off('dragstart', drag);
      map.off('zoomstart', markIfUser);
      map.off('pitchstart', markIfUser);
      map.off('moveend', settle);
    };
  }, [ready]);

  useEffect(() => {
    const map = mapRef.current;
    const host = hostRef.current;
    if (!ready || !map || !host) return;
    const before = prev.current;
    prev.current = { selectedId, planKey, top: covered.top, bottom: covered.bottom };
    const resized = before.top !== covered.top || before.bottom !== covered.bottom;

    if (selectedId) {
      const place = latest.current.places.find((p) => p.id === selectedId) ?? PLACES.find((p) => p.id === selectedId);
      if (!place) return;
      if (before.selectedId !== selectedId) dragged.current = keepOnClose.current = false;
      else if (!resized || dragged.current) return;
      if (!before.selectedId) {
        const view = moved.current ? { center: map.getCenter(), zoom: map.getZoom() } : null;
        saved.current = { from: before.planKey, view };
      }
      move(
        {
          center: place.lngLat,
          zoom: Math.min(13.5, Math.max(12.5, map.getZoom())),
          pitch: 50,
          bearing: 0,
          offset: focusOffset(host, covered),
        },
        before.selectedId === selectedId ? 260 : 700,
      );
      return;
    }
    const last = saved.current;
    saved.current = null;
    dragged.current = false;
    if (before.selectedId && keepOnClose.current) keepOnClose.current = false;
    else if (before.selectedId && last?.view && last.from === planKey && moved.current) {
      move({ ...last.view, pitch: basePitch(), bearing: 0 }, 700);
    } else if (before.selectedId || before.planKey !== planKey) {
      // Đổi khu hay đổi ngày thì ôm lại từ đầu, kể cả khi đang đóng một điểm.
      moved.current = false;
      goOverview(700);
    } else if (resized && !moved.current) goOverview(260);
  }, [ready, selectedId, planKey, covered.top, covered.bottom]);

  // Vuốt thẻ hoặc bấm dòng lịch: dời tới điểm, không mở, không đổi mức zoom.
  useEffect(() => {
    const host = hostRef.current;
    if (!ready || !host || !focusedId || latest.current.selectedId) return;
    const place = latest.current.places.find((p) => p.id === focusedId);
    if (!place) return;
    moved.current = true;
    move({ center: place.lngLat, offset: focusOffset(host, latest.current.covered) }, 400);
  }, [ready, focusedId]);

  return {
    tilted,
    goHome: () => {
      saved.current = null;
      moved.current = false;
      goOverview(700);
    },
    openCluster: (ids: string[]) => {
      const map = mapRef.current;
      const host = hostRef.current;
      if (!map || !host) return;
      const points = latest.current.places.filter((p) => ids.includes(p.id)).map((p) => p.lngLat);
      moved.current = true;
      keepOnClose.current = !!latest.current.selectedId;
      move(clusterView(host, points, latest.current.covered, map.getZoom()), 700);
    },
    toggle3d: () => {
      const next = !tilted;
      try {
        sessionStorage.setItem(KEY_3D, next ? '1' : '0');
      } catch {
        // Trình duyệt chặn lưu thì chỉ không nhớ được lựa chọn.
      }
      setTilted(next);
      move({ pitch: next ? PITCH_3D : 0 }, 400);
    },
  };
}
