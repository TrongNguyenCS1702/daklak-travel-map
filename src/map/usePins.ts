/** Giữ cột mốc trên bản đồ khớp với dữ liệu. Gom lại khi bản đồ đứng yên, không theo từng khung hình. */
import { useEffect, useRef, type RefObject } from 'react';
import type { Map as MLMap, Marker } from 'maplibre-gl';
import { BMT_ORIGIN } from '../data/types';
import { driveMinutes } from '../lib/driveTime';
import { sizeOf } from './camera';
import { buildPins, type PinInput } from './clusters';
import { createPin, updatePin, type PinHandlers } from './markers';

type Entry = { marker: Marker; el: HTMLButtonElement; ids: string[]; focused: boolean };
type Scene = Pick<PinInput, 'places' | 'stops' | 'mode' | 'activeDay' | 'selectedId' | 'focusedId' | 'liked' | 'dots'> & { covered: { bottom: number } };

interface Props extends Scene {
  mapRef: RefObject<MLMap | null>;
  hostRef: RefObject<HTMLDivElement | null>;
  mlRef: RefObject<typeof import('maplibre-gl') | null>;
  ready: boolean;
  hoveredId: string | null;
  handlers: PinHandlers;
}

const drive = (id: string) => driveMinutes(BMT_ORIGIN.id, id);

export function usePins(props: Props) {
  const latest = useRef(props);
  latest.current = props;
  const entries = useRef(new Map<string, Entry>());

  const highlight = () => {
    const hovered = latest.current.hoveredId;
    for (const { el, ids, focused } of entries.current.values()) {
      el.classList.toggle('pin--xem', focused || (!!hovered && ids.includes(hovered)));
    }
  };

  const regroup = () => {
    const { mapRef, hostRef, mlRef, covered, places, stops, mode, activeDay, selectedId, focusedId, liked, dots } = latest.current;
    const map = mapRef.current;
    const host = hostRef.current;
    const ml = mlRef.current;
    if (!map || !host || !ml) return;
    const pins = buildPins({
      places, stops, mode, activeDay, selectedId, focusedId, liked, dots, drive,
      zoom: map.getZoom(),
      project: (lngLat) => map.project(lngLat),
      size: sizeOf(host),
    });
    const keys = new Set(pins.map((p) => p.key));
    /** Cột đang giữ focus sắp bị gỡ (mở cụm bằng phím): trao focus cho cột thay nó. */
    let refocus: string[] | null = null;
    for (const [key, entry] of entries.current) {
      if (keys.has(key)) continue;
      if (document.activeElement === entry.el) refocus = entry.ids;
      entry.marker.remove();
      entries.current.delete(key);
    }
    // Đọc cỡ khung một lần trước khi ghi: đọc lại sau mỗi cột là trình duyệt dựng lại bố cục từng lần.
    const { width, height } = sizeOf(host);
    for (const pin of pins) {
      let entry = entries.current.get(pin.key);
      if (!entry) {
        const el = createPin({
          onPick: (ids) => latest.current.handlers.onPick(ids),
          onHover: (id) => latest.current.handlers.onHover(id),
        });
        updatePin(el, pin);
        const marker = new ml.Marker({ element: el, anchor: 'bottom' }).setLngLat(pin.lngLat).addTo(map);
        entry = { marker, el, ids: pin.ids, focused: pin.focused };
        entries.current.set(pin.key, entry);
      } else updatePin(entry.el, pin);
      entry.ids = pin.ids;
      entry.focused = pin.focused;
      // Marker neo ở chân: chấm 14px thì hạ nửa chiều cao cho tâm nằm đúng chỗ.
      entry.marker.setLngLat(pin.lngLat).setOffset([pin.offsetX, pin.dot ? 7 : 0]);
      // Cột ngoài khung hay nằm sau tấm kéo thì Tab bỏ qua: focus vào chỗ không thấy được.
      const at = map.project(pin.lngLat);
      entry.el.tabIndex = at.x < 0 || at.y < 0 || at.x > width || at.y > height - covered.bottom ? -1 : 0;
    }
    highlight();
    const next = refocus && pins.find((p) => p.ids.some((id) => refocus.includes(id)));
    if (next) entries.current.get(next.key)!.el.focus({ preventScroll: true });
  };

  useEffect(() => {
    const map = props.mapRef.current;
    if (!props.ready || !map) return;
    map.on('moveend', regroup);
    return () => {
      map.off('moveend', regroup);
      for (const { marker } of entries.current.values()) marker.remove();
      entries.current.clear();
    };
  }, [props.ready]);

  // So theo nội dung: nơi gọi có thể tạo mảng mới ở mỗi lần vẽ.
  const placesKey = props.places.map((p) => p.id).join();
  const stopsKey = props.stops.map((s) => `${s.day}.${s.id}.${s.order}.${s.late ?? ''}`).join();
  const heartsKey = `${props.liked?.join()}|${props.dots?.join()}`;
  useEffect(() => {
    if (props.ready) regroup();
  }, [props.ready, heartsKey, placesKey, stopsKey, props.mode, props.activeDay, props.selectedId, props.focusedId]);

  useEffect(highlight, [props.hoveredId]);
}
