import { useEffect, useMemo, useState } from 'react';
import { PLACES, VISIBLE_PLACES } from './data/places';
import type { Category } from './data/types';
import type { Plan } from './lib/itinerary';
import { dayStops } from './lib/timeline';
import { usePlanSession } from './lib/usePlanSession';
import { useRoute } from './lib/useRoute';
import { clusterName } from './map/clusters';
import ExploreArea from './ui/areas/ExploreArea';
import GuideArea from './ui/areas/GuideArea';
import ItineraryArea from './ui/areas/ItineraryArea';
import PrepareArea from './ui/areas/PrepareArea';
import { filterPlaces } from './ui/explore/filterPlaces';
import PlanNotice from './ui/PlanNotice';
import AppShell, { AREA_LABEL } from './ui/shell/AppShell';
import MapStage from './ui/shell/MapStage';
import Sheet from './ui/shell/Sheet';
import { useShellSheet } from './ui/shell/useShellSheet';

const KNOWN_IDS = new Set(PLACES.map((p) => p.id));

export default function App() {
  const session = usePlanSession(KNOWN_IDS);
  const { plan } = session;
  const nav = useRoute();
  const { route } = nav;
  const selected = (route.area === 'kham-pha' && VISIBLE_PLACES.find((p) => p.id === route.placeId)) || null;
  const sheet = useShellSheet(route, nav);
  const [query, setQuery] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  /** Thẻ đang đứng yên trong dải vuốt: bản đồ dời tới điểm đó. */
  const [focusedId, setFocusedId] = useState<string | null>(null);
  /** Cụm vừa bấm trên bản đồ: danh sách chỉ còn các điểm đó, bản đồ vẫn đủ. */
  const [cluster, setCluster] = useState<string[] | null>(null);
  const exploring = route.area === 'kham-pha';
  const shown = useMemo(() => filterPlaces(VISIBLE_PLACES, query, categories), [query, categories]);
  // Bản đồ hiện đúng những điểm đang lọc; điểm đang mở thì luôn có.
  const mapPlaces = useMemo(() => {
    const list = exploring ? shown : VISIBLE_PLACES;
    return selected && !list.includes(selected) ? [...list, selected] : list;
  }, [exploring, shown, selected]);
  const listed = useMemo(() => (cluster ? shown.filter((p) => cluster.includes(p.id)) : shown), [shown, cluster]);
  const desktop = sheet.mode === 'page';
  useEffect(() => {
    setFocusedId(null);
    setHoveredId(null);
  }, [route.area, selected?.id]);
  /** Đổi cách tìm thì bỏ lọc theo cụm và thôi bám theo thẻ cũ. */
  const refilter = () => {
    setCluster(null);
    setFocusedId(null);
  };
  const openCluster = (ids: string[]) => {
    if (!exploring) return;
    setCluster(ids);
    setFocusedId(null);
    if (selected) nav.close();
  };
  /** Điện thoại: ô tìm nổi che mép trên bản đồ. */
  const searchCover = exploring && !selected && sheet.mode === 'sheet' ? 62 : 0;
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (session.linkResolved) nav.replace({ area: 'lich-trinh' });
  }, [session.linkResolved, nav.replace]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const mapMode = route.area === 'lich-trinh' ? 'lich-trinh' : 'kham-pha';
  const stops = ([1, 2, 3] as const).flatMap((day) => dayStops(plan, day).map((s) => ({ ...s, day })));
  const openPlace = (id: string) => {
    sheet.resetDetail();
    nav.navigate({ area: 'kham-pha', placeId: id });
  };
  const changePlan = (next: Plan, message: string) => {
    session.change(next);
    setToast(message);
  };
  const chooseShared = (use: boolean) => {
    session.chooseShared(use);
    nav.replace({ area: 'lich-trinh' });
  };

  const notice = (
    <PlanNotice
      message={
        session.viewingShared
          ? 'Bạn đang xem lịch được gửi tới'
          : session.linkError
            ? 'Link lịch trình bị thiếu hoặc hỏng'
            : ''
      }
    >
      {session.viewingShared ? (
        <>
          <button type="button" className="btn btn--primary" onClick={() => chooseShared(true)}>
            Dùng lịch này
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => chooseShared(false)}>
            Giữ lịch của mình
          </button>
        </>
      ) : (
        <button type="button" className="btn btn--ghost" onClick={session.dismissLinkError} aria-label="Đóng thông báo">
          Đóng
        </button>
      )}
    </PlanNotice>
  );

  const panel = (
    <Sheet
      mode={sheet.mode}
      label={AREA_LABEL[route.area]}
      level={sheet.level}
      heights={sheet.heights}
      onLevelChange={sheet.setLevel}
    >
      {route.area === 'kham-pha' && (
        <ExploreArea
          places={listed}
          cluster={cluster && `${cluster.length} điểm quanh ${clusterName(cluster, VISIBLE_PLACES)}`}
          onClearCluster={() => setCluster(null)}
          allPlaces={PLACES}
          plan={plan}
          query={query}
          onQuery={(q) => {
            refilter();
            setQuery(q);
          }}
          categories={categories}
          onCategories={(v) => {
            refilter();
            setCategories(v);
          }}
          selected={selected}
          level={sheet.level}
          floating={sheet.mode === 'sheet'}
          hoveredId={hoveredId}
          onHoverPlace={setHoveredId}
          onFocusPlace={setFocusedId}
          onOpenPlace={openPlace}
          onClosePlace={nav.close}
          onChangePlan={changePlan}
          onOpenCulture={(id) => nav.navigate({ area: 'cam-nang', sectionId: id })}
          onShowOnMap={() => sheet.setLevel('thap')}
        />
      )}
      {route.area === 'lich-trinh' && (
        <ItineraryArea plan={plan} places={PLACES} onChange={session.change} onOpenPlace={openPlace} day={route.day} />
      )}
      {route.area === 'cam-nang' && (
        <GuideArea
          sectionId={route.sectionId ?? null}
          onSectionChange={(id) => nav.replace({ area: 'cam-nang', sectionId: id ?? undefined })}
          onOpenPlace={openPlace}
        />
      )}
      {route.area === 'chuan-bi' && <PrepareArea />}
    </Sheet>
  );

  return (
    <>
      <AppShell
        area={route.area}
        onArea={(area) => nav.navigate({ area })}
        notice={notice}
        panel={panel}
        stage={
          <MapStage
            places={mapPlaces}
            mode={mapMode}
            stops={stops}
            activeDay={(route.area === 'lich-trinh' && route.day) || null}
            selectedId={selected?.id ?? null}
            hoveredId={desktop && exploring ? hoveredId : null}
            onHover={desktop ? setHoveredId : undefined}
            focusedId={!desktop && exploring ? focusedId : null}
            onOpenCluster={openCluster}
            covered={{ top: searchCover, bottom: sheet.covered.bottom }}
            onSelect={(id) => (id ? openPlace(id) : nav.close())}
            onUserPan={() => {
              setFocusedId(null);
              sheet.lower();
            }}
          />
        }
      />
      <div className="toast-vung" role="status">
        {toast && <p className="toast">{toast}</p>}
      </div>
    </>
  );
}
