/** Các điểm còn lại của ngày, chạm để xem chi tiết. */
import type { Place } from '../../data/types';
import { fmtClock } from '../../lib/timeline';
import type { TodayStop } from '../../lib/today';
import { round5 } from './wording';

export interface StopListProps {
  title: string;
  stops: TodayStop[];
  /** Điểm đã đi qua: giờ theo lịch không còn nghĩa. */
  timeless?: boolean;
  nameOf: (id: string) => string;
  placeOf: (id: string) => Place | undefined;
  onOpenPlace: (id: string) => void;
}

export default function StopList({ title, stops, timeless, nameOf, placeOf, onOpenPlace }: StopListProps) {
  if (!stops.length) return null;
  return (
    <div className="hn__sau">
      <h3>{title}</h3>
      <ul>
        {stops.map((s) => (
          <li key={s.id}>
            {!timeless && <time>{fmtClock(round5(s.projectedStartMin))}</time>}
            {placeOf(s.id) ? (
              <button type="button" data-today={s.id} onClick={() => onOpenPlace(s.id)}>
                {nameOf(s.id)}
              </button>
            ) : (
              <span>{nameOf(s.id)}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
