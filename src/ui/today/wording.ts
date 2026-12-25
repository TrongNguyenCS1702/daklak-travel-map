/** Chữ của cột cây số và khối trễ, tính từ trạng thái hôm nay. */
import type { Place } from '../../data/types';
import { fmtMinutes } from '../../lib/format';
import { fmtClock } from '../../lib/timeline';
import type { TodayState } from '../../lib/today';

export type Going = Extract<TodayState, { phase: 'dang-di' }>;

/** Trễ từ chừng này phút thì mũ đổi sang báo trễ. */
export const LATE_FROM = 10;

/** Giờ về tới Buôn Ma Thuột, tính từ điểm đang ở hoặc lúc rời điểm cuối. */
function homeAt({ stops, currentIndex, nowMin, homeMin }: Going, leftAt: number | undefined): number {
  const last = stops[stops.length - 1];
  const back = homeMin! - last.leaveMin;
  if (currentIndex !== null) {
    const at = stops[currentIndex];
    return Math.max(nowMin, at.projectedStartMin + at.leaveMin - at.startMin) + back;
  }
  if (leftAt === undefined) return homeMin!;
  // Giờ rời ghi sau nửa đêm theo đồng hồ.
  return (nowMin >= 1440 && leftAt < 720 ? leftAt + 1440 : leftAt) + back;
}

export interface Cap { label: string; big: string; sub: string; long?: boolean }

export function capOf(view: Going, preview: boolean, leftAt: number | undefined): Cap {
  const { nextIndex, currentIndex, leaveByMin, lateMin, nowMin, onRoadEta, day } = view;
  if (nextIndex === null) {
    const label = currentIndex === null ? `Xong Ngày ${day}` : `Điểm cuối Ngày ${day}`;
    return { label, big: fmtClock(homeAt(view, leftAt)), sub: 'về tới Buôn Ma Thuột' };
  }
  const leave = fmtClock(leaveByMin!);
  if (preview) return { label: 'Rời đi lúc', big: leave, sub: 'giờ xuất phát' };
  if (onRoadEta !== null) return { label: 'Tới nơi khoảng', big: fmtClock(onRoadEta), sub: 'đang trên đường' };
  if (lateMin >= LATE_FROM) {
    return { label: 'Trễ so với lịch', big: fmtMinutes(Math.round(lateMin / 5) * 5), sub: 'nên đi ngay', long: true };
  }
  if (nowMin >= leaveByMin!) return { label: 'Tới giờ rồi', big: leave, sub: 'nên đi ngay' };
  return { label: 'Rời đi lúc', big: leave, sub: `còn ${fmtMinutes(leaveByMin! - nowMin)} nữa` };
}

/** Giờ tới điểm kế nếu đi đúng lịch, hoặc đi ngay khi đã trễ. */
export const arrivalOf = (view: Going): number =>
  view.onRoadEta ?? Math.max(view.arriveMin!, view.stops[view.nextIndex!].startMin);

export interface OpenLine { text: string; bad?: true }

/** Giờ mở cửa của điểm kế, nói theo lúc tới nơi. */
export function openLine(view: Going, place: Place): OpenLine {
  const open = view.nextOpen;
  if (open?.state === 'mo') {
    const arrive = arrivalOf(view);
    const stop = view.stops[view.nextIndex!];
    if (open.until - arrive > 1440) return { text: 'Mở cả ngày đêm' };
    const left = open.until - arrive;
    if (left < stop.leaveMin - stop.startMin) {
      return { text: `Đóng cửa lúc ${fmtClock(open.until)}, tới nơi chỉ còn ${fmtMinutes(left)}` };
    }
    return { text: `Mở tới ${fmtClock(open.until)}` };
  }
  if (open?.state === 'dong') {
    if (open.closedAllDay) return { text: 'Hôm nay đóng cửa', bad: true };
    if (open.opensAt !== undefined) return { text: `Tới nơi chưa mở, mở lúc ${fmtClock(open.opensAt)}`, bad: true };
    return { text: 'Tới lúc đó đã đóng cửa', bad: true };
  }
  return { text: place.hours ? `Giờ mở cửa: ${place.hours}` : 'Chưa rõ giờ mở cửa' };
}

/** Khối trễ: hậu quả. `lead` in đậm, `rest` theo sau. */
export function consequence(view: Going, name: string): { lead: string; rest: string; bad: boolean } {
  const open = view.nextOpen;
  const arrive = view.onRoadEta ?? view.arriveMin!;
  const at = `${name} lúc ${fmtClock(arrive)}`;
  if (open?.state === 'dong') {
    const why = open.closedAllDay ? 'hôm nay đóng cửa' : open.opensAt !== undefined ? 'chưa mở cửa' : 'đã đóng cửa';
    return { lead: `Tới ${at}, ${why}.`, rest: '', bad: true };
  }
  const lead = `Cứ đi tiếp thì tới ${at},`;
  if (open?.state !== 'mo' || open.until - arrive > 1440) return { lead: lead.slice(0, -1) + '.', rest: '', bad: false };
  const stop = view.stops[view.nextIndex!];
  const left = open.until - arrive;
  const rest =
    left < stop.leaveMin - stop.startMin
      ? `chỉ còn ${fmtMinutes(left)} trước giờ đóng cửa ${fmtClock(open.until)}.`
      : `vẫn kịp trước giờ đóng cửa ${fmtClock(open.until)}.`;
  return { lead, rest, bad: false };
}
