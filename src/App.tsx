import { useEffect, useMemo, useState } from 'react';
import { PLACES, VISIBLE_PLACES } from './data/places';
import { CATEGORIES, type Category } from './data/types';
import type { Plan } from './lib/itinerary';
import { usePlanSession } from './lib/usePlanSession';
import { useRoute } from './lib/useRoute';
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
const ALL_CATEGORIES = new Set(CATEGORIES);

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
  /** Thẻ đang đứng yên trong dải vuốt: bản đồ mới sẽ đọc để dời tới điểm đó. */
  const [focusedId, setFocusedId] = useState<string | null>(null);
  void focusedId;
  const exploring = route.area === 'kham-pha';
  const shown = useMemo(() => filterPlaces(VISIBLE_PLACES, query, categories), [query, categories]);
  // Bản đồ hiện đúng những điểm đang lọc; điểm đang mở thì luôn có.
  const mapPlaces = useMemo(() => {
    const list = exploring ? shown : VISIBLE_PLACES;
    return selected && !list.includes(selected) ? [...list, selected] : list;
  }, [exploring, shown, selected]);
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
          places={shown}
          allPlaces={PLACES}
          plan={plan}
          query={query}
          onQuery={setQuery}
          categories={categories}
          onCategories={setCategories}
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
      {route.area === 'chuan-bi' && (
        <PrepareArea
          plan={plan}
          onChangePlan={changePlan}
          onOpenPlace={openPlace}
          onOpenGuide={(id) => nav.navigate({ area: 'cam-nang', sectionId: id })}
          onOpenDay={(day) => nav.navigate({ area: 'lich-trinh', day })}
        />
      )}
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
            visibleCategories={ALL_CATEGORIES}
            showLocked={plan.days === 3}
            selectedId={selected?.id ?? null}
            covered={{ top: searchCover, bottom: sheet.covered.bottom }}
            onSelect={(id) => (id ? openPlace(id) : nav.close())}
            onUserPan={sheet.lower}
          />
        }
      />
      <div className="toast-vung" role="status">
        {toast && <p className="toast">{toast}</p>}
      </div>
    </>
  );
}
