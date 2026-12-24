import { useEffect, useMemo, useState } from 'react';
import { PLACES, VISIBLE_PLACES } from './data/places';
import { CATEGORIES, type Category } from './data/types';
import { usePlanSession } from './lib/usePlanSession';
import { placeAt, type Plan } from './lib/itinerary';
import type { DayNumber } from './lib/route';
import { useRoute } from './lib/useRoute';
import ExploreArea from './ui/areas/ExploreArea';
import GuideArea from './ui/areas/GuideArea';
import ItineraryArea from './ui/areas/ItineraryArea';
import PrepareArea from './ui/areas/PrepareArea';
import { filterPlaces } from './ui/explore/filterPlaces';
import PlanNotice from './ui/PlanNotice';
import AppShell, { AREA_LABEL } from './ui/shell/AppShell';
import MapStage from './ui/shell/MapStage';
import { dayCount, daysText, planSize } from './ui/plan/board';
import UndoToast from './ui/plan/UndoToast';
import Sheet from './ui/shell/Sheet';
import { useShellSheet } from './ui/shell/useShellSheet';

const KNOWN_IDS = new Set(PLACES.map((p) => p.id));
const ALL_CATEGORIES = new Set(CATEGORIES);

export default function App() {
  const session = usePlanSession(KNOWN_IDS);
  const { plan } = session;
  const nav = useRoute();
  const { route } = nav;
  const selected = (route.area === 'kham-pha' && PLACES.find((p) => p.id === route.placeId)) || null;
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
  /** Ngày đang xem ở Lịch trình; địa chỉ không ghi thì là ngày 1. */
  const activeDay: DayNumber = (route.area === 'lich-trinh' && route.day && route.day <= dayCount(plan) && route.day) || 1;

  useEffect(() => {
    if (session.linkResolved) nav.replace({ area: 'lich-trinh' });
  }, [session.linkResolved, nav.replace]);

  const openPlace = (id: string) => {
    sheet.resetDetail();
    nav.navigate({ area: 'kham-pha', placeId: id });
  };
  /** Người mới thêm một điểm từ Khám phá thì cũng nhận luôn lịch gợi ý chưa chắc đã xem: nói rõ. */
  const changeFromExplore = (next: Plan, message: string) => {
    const added = PLACES.find((p) => placeAt(plan, p.id) === null && placeAt(next, p.id) !== null);
    session.change(next, message, undefined, added && `Đã thêm ${added.name} vào lịch gợi ý và lưu lại.`);
  };
  const chooseShared = (use: boolean) => {
    session.chooseShared(use);
    nav.replace({ area: 'lich-trinh' });
  };

  const notice = (
    <PlanNotice
      message={
        session.viewingShared
          ? `Lịch được gửi cho bạn: ${daysText(plan.days)}, ${planSize(plan)} điểm. Lịch của bạn vẫn còn nguyên.`
          : session.linkError
            ? 'Link lịch trình bị thiếu hoặc hỏng'
            : session.damaged
              ? 'Lịch đã lưu trên máy bị hỏng nên chưa đọc được. Bản gốc vẫn được giữ lại.'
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
        <button
          type="button"
          className="btn btn--ghost"
          onClick={session.linkError ? session.dismissLinkError : session.dismissDamaged}
          aria-label="Đóng thông báo"
        >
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
          onChangePlan={changeFromExplore}
          onOpenCulture={(id) => nav.navigate({ area: 'cam-nang', sectionId: id })}
          onShowOnMap={() => sheet.setLevel('thap')}
        />
      )}
      {route.area === 'lich-trinh' && (
        <ItineraryArea
          plan={plan}
          places={PLACES}
          trial={session.trial}
          desktop={sheet.mode === 'page'}
          day={activeDay}
          onDay={(day) => nav.replace({ area: 'lich-trinh', day })}
          onChange={session.change}
          onAccept={session.accept}
          onStartEmpty={session.startEmpty}
          onPreviewDays={session.previewDays}
          onOpenPlace={openPlace}
          undoLabel={session.undoLabel}
          onUndo={session.undo}
        />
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
            visibleCategories={ALL_CATEGORIES}
            showLocked={plan.days === 3}
            selectedId={selected?.id ?? null}
            covered={{ top: searchCover, bottom: sheet.covered.bottom }}
            onSelect={(id) => (id ? openPlace(id) : nav.close())}
            onUserPan={sheet.lower}
          />
        }
      />
      <UndoToast message={session.message} onUndo={session.undo} onClose={session.clearMessage} />
    </>
  );
}
