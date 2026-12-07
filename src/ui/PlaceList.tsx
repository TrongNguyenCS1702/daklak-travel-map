import type { Place } from '../data/types';
import { CATEGORY_ICON } from '../map/markers';
import { durationLabel } from '../lib/format';

const TIER_LABEL: Record<Place['tier'], string> = {
  'goi-y': 'Nên đi',
  them: 'Thêm nếu còn thời gian',
  'lan-sau': 'Để dành lần sau',
};

export interface PlaceListProps {
  places: Place[];
  onSelect: (id: string) => void;
  notice?: string;
}

export default function PlaceList({ places, onSelect, notice }: PlaceListProps) {
  const groups = (['goi-y', 'them', 'lan-sau'] as const).map((t) => ({
    tier: t,
    items: places.filter((p) => p.tier === t),
  }));
  return (
    <div className="placelist">
      {notice && <p className="placelist__notice" role="status">{notice}</p>}
      {groups.map(
        (g) =>
          g.items.length > 0 && (
            <section key={g.tier} className="placelist__group">
              <h2>{TIER_LABEL[g.tier]}</h2>
              <ul>
                {g.items.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="placelist__item" onClick={() => onSelect(p.id)}>
                      <span className="placelist__icon" aria-hidden="true">{CATEGORY_ICON[p.category]}</span>
                      <span className="placelist__text">
                        <strong>{p.name}</strong>
                        <span>{durationLabel(p.durationMin)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
    </div>
  );
}
