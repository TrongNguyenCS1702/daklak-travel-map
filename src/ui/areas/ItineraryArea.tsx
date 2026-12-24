import { useEffect, useRef } from 'react';
import type { Place } from '../../data/types';
import type { Plan } from '../../lib/itinerary';
import type { DayNumber } from '../../lib/route';
import ItineraryPanel from '../ItineraryPanel';
import '../panel.css';

export interface ItineraryAreaProps {
  plan: Plan;
  places: Place[];
  onChange: (plan: Plan) => void;
  onOpenPlace: (id: string) => void;
  /** Ngày trong địa chỉ (`#/lich-trinh/ngay-2`). */
  day?: DayNumber;
}

/** Khu Lịch trình. */
export default function ItineraryArea({ plan, places, onChange, onOpenPlace, day }: ItineraryAreaProps) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (day) root.current?.querySelectorAll('.day')[day - 1]?.scrollIntoView?.({ block: 'start' });
  }, [day]);
  return (
    <div className="khu" ref={root}>
      <ItineraryPanel plan={plan} places={places} onChange={onChange} onSelectPlace={onOpenPlace} />
    </div>
  );
}
