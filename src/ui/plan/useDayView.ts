import { useEffect, useMemo } from 'react';
import { cachedDayView } from '../../lib/dayViewCache';
import type { DayNumber } from '../../lib/itinerary';
import { useBoard } from './board';

/** Chỉ tính cho ngày đang bày; gõ ghi chú hay đang kéo thì không tính lại. */
export function useDayView(day: DayNumber) {
  const { plan, places, drive, liked } = useBoard();
  return useMemo(
    () => cachedDayView(plan, day, { places, drive, liked }),
    [plan.slots, plan.unscheduled, plan.days, plan.dayStart, plan.startDate, plan.custom, day, places, drive, liked],
  );
}

/**
 * Tính trước các ngày chưa bày, mỗi lúc máy rảnh một ngày, để bấm sang ngày khác là có ngay. Trình duyệt
 * không báo được lúc rảnh (Safari) thì chờ một nhịp.
 */
export function useWarmDays(days: DayNumber[]) {
  const { plan, places, drive, liked } = useBoard();
  useEffect(() => {
    const queue = [...days];
    let id = 0;
    const idle = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 200));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const next = () => {
      const day = queue.shift();
      if (day === undefined) return;
      cachedDayView(plan, day, { places, drive, liked });
      id = idle(next);
    };
    id = idle(next);
    return () => cancel(id);
  }, [plan.slots, plan.unscheduled, plan.days, plan.dayStart, plan.startDate, plan.custom, days.length, places, drive, liked]);
}
