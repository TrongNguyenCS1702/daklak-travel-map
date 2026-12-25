import { useRef } from 'react';
import type { DayNumber, SlotKey } from '../../lib/itinerary';
import PlanView, { type PlanViewProps } from '../plan/PlanView';
import { systemClock, tripToday, type Clock } from '../today/now';
import TodayToggle from '../today/TodayToggle';
import TodayView from '../today/TodayView';
import { driveMinutes } from '../../lib/driveTime';

export type ItineraryAreaProps = PlanViewProps & {
  /** Đang ở màn Hôm nay. */
  today?: boolean;
  clock?: Clock;
  /** Điểm đã tim: màn Hôm nay không đề nghị bỏ. */
  todayLiked?: ReadonlySet<string>;
  /** Đổi giữa Hôm nay và Cả chuyến. */
  onToday: (today: boolean) => void;
  onAllTrip: (day: DayNumber) => void;
  onTodayDay?: (day: DayNumber) => void;
};

/** Khu Lịch trình: cả chuyến, hoặc màn Hôm nay. */
export default function ItineraryArea({ today, clock = systemClock, onToday, onAllTrip, onTodayDay, todayLiked, ...props }: ItineraryAreaProps) {
  /** Buổi cần mở sẵn gợi ý khi sang Cả chuyến từ màn Hôm nay. */
  const gapAsked = useRef<SlotKey>(undefined);
  if (today) {
    return (
      <div className="khu khu--hn">
        <TodayToggle today onPick={onToday} />
        <TodayView
          plan={props.plan}
          places={props.places}
          drive={props.drive}
          liked={todayLiked}
          clock={clock}
          readOnly={props.readOnly}
          onChange={props.onChange}
          onOpenPlace={props.onOpenPlace}
          onAllTrip={(day) => {
            gapAsked.current = undefined;
            onAllTrip(day);
          }}
          onMore={(slot) => {
            gapAsked.current = slot;
            onAllTrip(Number(slot[0]) as DayNumber);
          }}
          onDay={onTodayDay}
        />
      </div>
    );
  }
  const inTrip = tripToday(props.plan, props.places, props.drive ?? driveMinutes, clock()) !== null;
  return (
    <div className="khu">
      {inTrip && <TodayToggle today={false} onPick={onToday} />}
      <PlanView
        {...props}
        openGap={gapAsked.current}
        onGapOpened={() => (gapAsked.current = undefined)}
        footer={
          !inTrip && (
            <button type="button" className="nut-chu plan__xem-thu" onClick={() => onToday(true)}>
              Xem thử màn Hôm nay
            </button>
          )
        }
      />
    </div>
  );
}
