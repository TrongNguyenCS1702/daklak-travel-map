import type { CultureSectionId, Place } from '../../data/types';
import FilterBar, { type FilterValue } from '../FilterBar';
import PlaceList from '../PlaceList';
import PlaceSheet from '../PlaceSheet';
import '../panel.css';

export interface ExploreAreaProps {
  places: Place[];
  filter: FilterValue;
  onFilter: (value: FilterValue) => void;
  /** Điểm đang mở trang chi tiết (theo `#/kham-pha/<id>`), null là đang ở danh sách. */
  selected: Place | null;
  inPlan: boolean;
  onOpenPlace: (id: string) => void;
  onClosePlace: () => void;
  onAdd: (place: Place) => void;
  onOpenCulture: (id: CultureSectionId) => void;
}

/** Khu Khám phá: chip lọc và danh sách, trang chi tiết nằm đè lên để giữ vị trí cuộn. */
export default function ExploreArea(props: ExploreAreaProps) {
  const { places, filter, selected } = props;
  const shown = filter === 'all' ? places : places.filter((p) => p.category === filter);
  return (
    <div className="khu">
      <div className={`khu khu--ds${selected ? ' khu--an' : ''}`}>
        <FilterBar value={filter} onChange={props.onFilter} />
        <PlaceList places={shown} onSelect={props.onOpenPlace} />
      </div>
      {selected && (
        <div className="khu khu--chitiet">
          <PlaceSheet
            key={selected.id}
            place={selected}
            inPlan={props.inPlan}
            onAdd={props.onAdd}
            onOpenCulture={props.onOpenCulture}
            onClose={props.onClosePlace}
          />
        </div>
      )}
    </div>
  );
}
