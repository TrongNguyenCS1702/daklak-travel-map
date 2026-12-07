import { useMemo, useState } from 'react';
import { PLACES } from './data/places';
import { CATEGORIES, type Category } from './data/types';
import MapView from './map/MapView';
import FilterBar, { type FilterValue } from './ui/FilterBar';
import PlaceList from './ui/PlaceList';
import PlaceSheet from './ui/PlaceSheet';

export default function App() {
  const [filter, setFilter] = useState<FilterValue>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [fallback, setFallback] = useState(false);

  const visibleCategories = useMemo(
    () => new Set<Category>(filter === 'all' ? CATEGORIES : [filter]),
    [filter],
  );
  const selected = PLACES.find((p) => p.id === selectedId) ?? null;
  const listPlaces = useMemo(() => PLACES.filter((p) => visibleCategories.has(p.category)), [visibleCategories]);

  return (
    <div className="app">
      <header className="app__header">
        <h1>Đắk Lắk · chuyến của mình</h1>
      </header>
      <div className="weave" aria-hidden="true" />
      <div className="app__body">
        <main className="app__stage">
          <FilterBar value={filter} onChange={setFilter} onOpenCulture={() => {}} />
          {fallback ? (
            <PlaceList
              places={listPlaces}
              onSelect={setSelectedId}
              notice="Không tải được bản đồ 3D (thiết bị hoặc mạng không hỗ trợ). Bạn vẫn xem danh sách và xếp lịch như bình thường."
            />
          ) : (
            <MapView
              places={PLACES}
              visibleCategories={visibleCategories}
              showLocked={false}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onFallback={() => setFallback(true)}
            />
          )}
          {selected && (
            <PlaceSheet
              place={selected}
              inPlan={false}
              onAdd={() => {}}
              onClose={() => setSelectedId(null)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
