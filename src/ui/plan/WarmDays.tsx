/** Không vẽ gì: nằm trong BoardContext để tính trước các ngày khác lúc máy rảnh. */
import type { DayNumber } from '../../lib/itinerary';
import { useWarmDays } from './useDayView';

export default function WarmDays({ days }: { days: DayNumber[] }) {
  useWarmDays(days);
  return null;
}
