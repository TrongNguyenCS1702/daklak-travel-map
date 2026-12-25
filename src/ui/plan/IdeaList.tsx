/** Danh sách chỗ có thể thêm: bấm tên để xem, bấm nút để đưa vào lịch. */
import type { Place } from '../../data/types';
import Icon from '../Icon';
import { useBoard } from './board';

export interface IdeaRow { place: Place; meta: string; onAdd: () => void }

/** Hàng gợi ý dùng được cả ngoài bảng lịch; `addText` thì nút ghi chữ thay cho dấu cộng. */
export function IdeaRows({ rows, onOpen, addText }: { rows: IdeaRow[]; onOpen: (id: string) => void; addText?: string }) {
  return (
    <ul className="gy-ds">
      {rows.map(({ place, meta, onAdd }) => (
        <li key={place.id} className="gy">
          <button type="button" className="gy__xem" data-today={place.id} onClick={() => onOpen(place.id)}>
            <b>{place.name}</b>
            <span>{meta}</span>
          </button>
          <button type="button" className={`gy__them${addText ? ' gy__them--chu' : ''}`} aria-label={`Thêm ${place.name} vào lịch`} onClick={onAdd}>
            {addText ?? <Icon name="cong" size={20} />}
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function IdeaList({ rows }: { rows: IdeaRow[] }) {
  const { openPlace } = useBoard();
  return <IdeaRows rows={rows} onOpen={openPlace} />;
}
