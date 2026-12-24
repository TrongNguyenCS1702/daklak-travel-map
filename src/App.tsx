import { useCallback, useEffect, useMemo, useState } from 'react';
import { PLACES } from './data/places';
import { CATEGORIES, type Category, type CultureSectionId, type Place } from './data/types';
import { driveMinutes } from './lib/driveTime';
import { addToPlan, type Plan } from './lib/itinerary';
import { openPlan } from './lib/planLink';
import { loadStoredPlan, storePlan } from './lib/storage';
import MapView from './map/MapView';
import CultureGuide from './ui/CultureGuide';
import FilterBar, { type FilterValue } from './ui/FilterBar';
import ItineraryPanel, { planSize } from './ui/ItineraryPanel';
import PlaceList from './ui/PlaceList';
import PlaceSheet from './ui/PlaceSheet';
import PlanNotice from './ui/PlanNotice';
import './ui/panel.css';

const KNOWN_IDS = new Set(PLACES.map((p) => p.id));

const dropHash = () => window.history.replaceState(null, '', window.location.pathname + window.location.search);

const SLOT_NAME = { sang: 'sáng', chieu: 'chiều', toi: 'tối' } as const;
function whereIs(plan: Plan, id: string): string {
  if (plan.unscheduled.includes(id)) return 'mục “Chưa xếp” (các buổi đã đầy)';
  for (const [k, l] of Object.entries(plan.slots)) {
    if (l?.includes(id)) {
      const [d, s] = k.split('-');
      return `buổi ${SLOT_NAME[s as keyof typeof SLOT_NAME]} ngày ${d}`;
    }
  }
  return 'lịch';
}

export default function App() {
  const [filter, setFilter] = useState<FilterValue>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [fallback, setFallback] = useState(false);
  const [opened] = useState(() => openPlan(window.location.hash, loadStoredPlan(KNOWN_IDS), KNOWN_IDS));
  const [plan, setPlan] = useState<Plan>(opened.incoming ?? opened.own);
  // Đang xem lịch được gửi tới: chưa lưu gì cho đến khi người dùng chọn.
  const [viewingShared, setViewingShared] = useState(opened.incoming !== null);
  const [linkError, setLinkError] = useState(opened.linkError);
  const [mapAttempt, setMapAttempt] = useState(0);
  const [panelOpen, setPanelOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [culture, setCulture] = useState<{ id: CultureSectionId | null } | null>(null);

  useEffect(() => {
    if (!viewingShared) storePlan(plan);
  }, [plan, viewingShared]);
  useEffect(() => {
    if (opened.dropHash) dropHash();
  }, [opened]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const visibleCategories = useMemo(
    () => new Set<Category>(filter === 'all' ? CATEGORIES : [filter]),
    [filter],
  );
  const selected = PLACES.find((p) => p.id === selectedId) ?? null;
  const listPlaces = useMemo(() => PLACES.filter((p) => visibleCategories.has(p.category)), [visibleCategories]);
  const inPlan = (id: string) =>
    plan.unscheduled.includes(id) || Object.values(plan.slots).some((l) => l?.includes(id));
  const count = planSize(plan);

  const onAdd = useCallback(
    (place: Place) => {
      const next = addToPlan(plan, place, PLACES);
      setPlan(next);
      setToast(`Đã thêm ${place.name} vào ${whereIs(next, place.id)}.`);
    },
    [plan],
  );
  const chooseShared = (use: boolean) => {
    if (!use) setPlan(opened.own);
    setViewingShared(false);
    dropHash();
  };
  const retryMap = () => {
    setFallback(false);
    setMapAttempt((n) => n + 1);
  };
  const pick = (id: string) => {
    setSelectedId(id);
    setPanelOpen(false);
  };

  return (
    <div className="app">
      <header className="app__header">
        <h1>Đắk Lắk · chuyến của mình</h1>
      </header>
      <div className="weave" aria-hidden="true" />
      {viewingShared && (
        <PlanNotice message="Bạn đang xem lịch được gửi tới">
          <button type="button" className="btn btn--primary" onClick={() => chooseShared(true)}>
            Dùng lịch này
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => chooseShared(false)}>
            Giữ lịch của mình
          </button>
        </PlanNotice>
      )}
      {linkError && (
        <PlanNotice message="Link lịch trình bị thiếu hoặc hỏng">
          <button type="button" className="btn btn--ghost" onClick={() => setLinkError(false)} aria-label="Đóng thông báo">
            Đóng
          </button>
        </PlanNotice>
      )}
      <div className="app__body">
        <main className="app__stage">
          <FilterBar value={filter} onChange={setFilter} onOpenCulture={() => setCulture({ id: null })} />
          {fallback ? (
            <PlaceList
              places={listPlaces}
              onSelect={pick}
              onRetry={retryMap}
              notice="Không tải được bản đồ 3D (thiết bị hoặc mạng không hỗ trợ). Bạn vẫn xem danh sách và xếp lịch như bình thường."
            />
          ) : (
            <MapView
              key={mapAttempt}
              places={PLACES}
              visibleCategories={visibleCategories}
              showLocked={plan.days === 3}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onFallback={() => setFallback(true)}
            />
          )}
          {selected && (
            <PlaceSheet
              place={selected}
              inPlan={inPlan(selected.id)}
              onAdd={onAdd}
              onOpenCulture={(id) => setCulture({ id })}
              onClose={() => setSelectedId(null)}
            />
          )}
          {toast && (
            <div className="toast" role="status">
              {toast}
            </div>
          )}
          <button
            type="button"
            className={`planbar${count === 0 ? ' planbar--empty' : ''}`}
            onClick={() => setPanelOpen(true)}
            aria-expanded={panelOpen}
          >
            <span>▸ Lịch trình</span>
            <span className="planbar__count">{count === 0 ? 'Chưa có điểm nào. Bấm để bắt đầu' : `${count} điểm ▴`}</span>
          </button>
        </main>
        <aside className={`panelwrap${panelOpen ? ' panelwrap--open' : ''}`}>
          <ItineraryPanel
            plan={plan}
            places={PLACES}
            onChange={setPlan}
            drive={driveMinutes}
            onSelectPlace={pick}
            onClose={() => setPanelOpen(false)}
          />
        </aside>
      </div>
      {culture && <CultureGuide openId={culture.id} onClose={() => setCulture(null)} />}
    </div>
  );
}
