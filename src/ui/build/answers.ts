import type { Pace, Taste } from '../../lib/buildPlan';
import type { DayLength } from '../../lib/itinerary';

/** Ba câu trả lời, chỉ nhớ trong phiên. Chưa chọn số ngày thì theo lịch đang có. */
export interface Answers {
  days?: DayLength;
  tastes: Taste[];
  pace: Pace;
}

export const FIRST_ANSWERS: Answers = { tastes: [], pace: 'vua' };
