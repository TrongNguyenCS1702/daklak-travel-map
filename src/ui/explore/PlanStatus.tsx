import type { Place } from '../../data/types';
import { placeAt, type Plan } from '../../lib/itinerary';
import { planStops } from '../../lib/planStops';
import { fmtClock, slotTimeline, startNote } from '../../lib/timeline';
import { dayOf, slotText } from './planText';

export interface PlanStatusProps {
  place: Place;
  plan: Plan;
  known: Place[];
  drive: (a: string, b: string) => number;
  onRemove: () => void;
  trial?: boolean;
}

/** Điểm đang nằm ở đâu trong lịch, kèm nút bỏ. */
export default function PlanStatus({ place, plan, known, drive, onRemove, trial }: PlanStatusProps) {
  const at = placeAt(plan, place.id);
  if (!at) return null;
  const day = at === 'unscheduled' ? 0 : dayOf(at);
  const time = at === 'unscheduled' ? null : slotTimeline(plan, at, known, drive).find((e) => e.id === place.id);
  const tour = at !== 'unscheduled' && time ? startNote(place, at, time) : null;
  const order = planStops(plan, known).find((s) => s.id === place.id)?.order;
  return (
    <div className={`tt tt--${day}`}>
      {order && (
        <span className={`moc moc--${day}`} aria-hidden="true">
          {order}
        </span>
      )}
      <p>
        {trial && <span>Lịch gợi ý:</span>}
        <b>{at === 'unscheduled' ? 'Chưa xếp vào buổi nào' : slotText(at)}</b>
        {time && <span>{`${fmtClock(time.startMin)}–${fmtClock(time.leaveMin)}`}</span>}
        {tour && <span className={tour.warn ? 'tt__tre' : undefined}>{tour.text}</span>}
      </p>
      <button type="button" className="tt__bo" onClick={onRemove}>
        Bỏ khỏi lịch
      </button>
    </div>
  );
}
