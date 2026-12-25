/** Danh sách chỗ có thể thêm: bấm tên để xem, bấm ô cộng để đưa vào lịch. */
import type { Place } from '../../data/types';
import Icon from '../Icon';
import { useBoard } from './board';

export interface IdeaRow { place: Place; meta: string; onAdd: () => void }

export default function IdeaList({ rows }: { rows: IdeaRow[] }) {
  const { openPlace } = useBoard();
  return (
    <ul className="gy-ds">
      {rows.map(({ place, meta, onAdd }) => (
        <li key={place.id} className="gy">
          <button type="button" className="gy__xem" onClick={() => openPlace(place.id)}>
            <b>{place.name}</b>
            <span>{meta}</span>
          </button>
          <button type="button" className="gy__them" aria-label={`Thêm ${place.name} vào lịch`} onClick={onAdd}>
            <Icon name="cong" size={20} />
          </button>
        </li>
      ))}
    </ul>
  );
}
