/** Ngày thật của chuyến đi. `YYYY-MM-DD` luôn là ngày theo lịch của máy, không đi qua UTC. */
import type { DayNumber, Plan } from './itinerary';

export const WEEKDAYS = ['Chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy'];

export function parseDate(text: string | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text ?? '');
  if (!m) return null;
  const [y, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 2000) return null; // năm đang gõ dở trong ô chọn ngày
  const date = new Date(y, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

const two = (n: number) => String(n).padStart(2, '0');
export const toISO = (d: Date): string => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const addDays = (d: Date, n: number): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

const serial = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
export const daysBetween = (from: Date, to: Date): number => serial(to) - serial(from);

/** "16/1" */
export const shortDate = (d: Date): string => `${d.getDate()}/${d.getMonth() + 1}`;

/** Lịch 2,5 ngày có đủ ba ngày, ngày cuối chỉ có sáng và trưa. */
export const tripDays = (plan: Plan): DayNumber[] => (plan.days === 2 ? [1, 2] : [1, 2, 3]);

export function dayDate(plan: Plan, day: DayNumber): Date | null {
  const start = parseDate(plan.startDate);
  return start && addDays(start, day - 1);
}

/** "Ngày 1, thứ Bảy 16/1", chưa chọn ngày đi thì "Ngày 1". */
export function dayLabel(plan: Plan, day: DayNumber): string {
  const date = dayDate(plan, day);
  return date ? `Ngày ${day}, ${WEEKDAYS[date.getDay()]} ${shortDate(date)}` : `Ngày ${day}`;
}

/** Hôm nay (theo ngày của máy) là ngày thứ mấy của chuyến; ngoài chuyến thì null. */
export function tripDayOf(plan: Plan, now: Date): DayNumber | null {
  const start = parseDate(plan.startDate);
  return start ? (tripDays(plan)[daysBetween(start, now)] ?? null) : null;
}

/** "15–17/1", qua tháng thì "31/1–2/2"; chưa chọn ngày đi thì null. */
export function tripRange(plan: Plan): string | null {
  const first = dayDate(plan, 1);
  const last = dayDate(plan, tripDays(plan).at(-1)!);
  if (!first || !last) return null;
  return `${first.getMonth() === last.getMonth() ? first.getDate() : shortDate(first)}–${shortDate(last)}`;
}
