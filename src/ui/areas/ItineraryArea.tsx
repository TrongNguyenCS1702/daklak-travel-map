import PlanView, { type PlanViewProps } from '../plan/PlanView';

export type ItineraryAreaProps = PlanViewProps;

/** Khu Lịch trình. */
export default function ItineraryArea(props: ItineraryAreaProps) {
  return (
    <div className="khu">
      <PlanView {...props} />
    </div>
  );
}
