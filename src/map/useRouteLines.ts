/** Đường đi theo ngày ở khu Lịch trình. Dữ liệu đường chỉ tải khi cần. */
import { useEffect, type RefObject } from 'react';
import type { GeoJSONSource, Map as MLMap } from 'maplibre-gl';
import type { Place } from '../data/types';
import type { Day, MapMode, Stop } from './clusters';
import { ROUTE_SOURCE, routeLayerIds } from './mapTheme';
import { routeLookup, type PackedRoutes } from './routePack';
import { routeFeatures, type RouteCollection } from './routes';

const DIMMED = 0.28;
const EMPTY: RouteCollection = { type: 'FeatureCollection', features: [] };

export function useRouteLines(
  mapRef: RefObject<MLMap | null>,
  ready: boolean,
  { places, stops, mode, activeDay }: { places: Place[]; stops: Stop[]; mode: MapMode; activeDay: Day | null },
) {
  const stopsKey = stops.map((s) => `${s.day}.${s.id}.${s.order}`).join();

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const source = map.getSource(ROUTE_SOURCE) as GeoJSONSource | undefined;
    if (mode !== 'lich-trinh' || !stops.length) {
      source?.setData(EMPTY);
      return;
    }
    let cancelled = false;
    import('../data/routeLines.json').then(
      ({ default: data }) => {
        if (!cancelled) source?.setData(routeFeatures(stops, places, routeLookup(data as PackedRoutes)));
      },
      // Không tải được dữ liệu đường thì vẫn nối thẳng.
      () => {
        if (!cancelled) source?.setData(routeFeatures(stops, places, () => undefined));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [ready, mode, stopsKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || mode !== 'lich-trinh') return;
    const firstLabel = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
    for (const day of [1, 2, 3] as const) {
      const opacity = activeDay === null || day === activeDay ? 1 : DIMMED;
      for (const id of routeLayerIds(day)) map.setPaintProperty(id, 'line-opacity', opacity);
    }
    // Ngày đang xem vẽ đè lên hai ngày kia.
    if (activeDay !== null) for (const id of routeLayerIds(activeDay)) map.moveLayer(id, firstLabel);
  }, [ready, mode, activeDay]);
}
