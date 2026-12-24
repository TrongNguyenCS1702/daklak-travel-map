import { useEffect, useState } from 'react';
import { PLACES, VISIBLE_PLACES } from './data/places';
import type { Place } from './data/types';
import { addToPlan } from './lib/itinerary';
import { dayStops } from './lib/timeline';
import { usePlanSession } from './lib/usePlanSession';
import { useRoute } from './lib/useRoute';
import { whereIs } from './lib/whereIs';
import type { FilterValue } from './ui/FilterBar';
import ExploreArea from './ui/areas/ExploreArea';
import GuideArea from './ui/areas/GuideArea';
import ItineraryArea from './ui/areas/ItineraryArea';
import PrepareArea from './ui/areas/PrepareArea';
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
  const selected = (route.area === 'kham-pha' && PLACES.find((p) => p.id === route.placeId)) || null;
  const sheet = useShellSheet(route, nav);
  const [filter, setFilter] = useState<FilterValue>('all');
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
  const mapPlaces = VISIBLE_PLACES.filter((p) => mapMode === 'lich-trinh' || filter === 'all' || p.category === filter);
  const stops = ([1, 2, 3] as const).flatMap((day) => dayStops(plan, day).map((s) => ({ ...s, day })));
  const openPlace = (id: string) => {
    sheet.resetDetail();
    nav.navigate({ area: 'kham-pha', placeId: id });
  };
  const onAdd = (place: Place) => {
    const next = addToPlan(plan, place, PLACES);
    session.change(next);
    setToast(`Đã thêm ${place.name} vào ${whereIs(next, place.id)}.`);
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
          places={PLACES}
          filter={filter}
          onFilter={setFilter}
          selected={selected}
          inPlan={!!selected && whereIs(plan, selected.id) !== null}
          onOpenPlace={openPlace}
          onClosePlace={nav.close}
          onAdd={onAdd}
          onOpenCulture={(id) => nav.navigate({ area: 'cam-nang', sectionId: id })}
        />
      )}
      {route.area === 'lich-trinh' && (
        <ItineraryArea plan={plan} places={PLACES} onChange={session.change} onOpenPlace={openPlace} day={route.day} />
      )}
      {route.area === 'cam-nang' && <GuideArea sectionId={route.sectionId ?? null} />}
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
            covered={sheet.covered}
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
