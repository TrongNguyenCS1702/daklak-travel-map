import { useMemo } from 'react';
import { dayView } from '../../lib/dayView';
import type { DayNumber } from '../../lib/itinerary';
import { useBoard } from './board';

/** Chỉ tính cho ngày đang bày; gõ ghi chú hay đang kéo thì không tính lại. */
export function useDayView(day: DayNumber) {
  const { plan, places, drive, liked } = useBoard();
  return useMemo(
    () => dayView(plan, day, { places, drive, liked }),
    [plan.slots, plan.unscheduled, plan.days, plan.dayStart, plan.startDate, plan.custom, day, places, drive, liked],
  );
}
