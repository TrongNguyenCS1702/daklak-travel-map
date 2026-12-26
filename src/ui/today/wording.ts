/** Chữ của cột cây số và khối trễ, tính từ trạng thái hôm nay. */
import { BMT_ORIGIN, type Place } from '../../data/types';
import { fmtMinutes } from '../../lib/format';
import { fmtClock } from '../../lib/timeline';
import type { TodayState } from '../../lib/today';

export type Going = Extract<TodayState, { phase: 'dang-di' }>;

/** Trễ từ chừng này phút thì mũ đổi sang báo trễ. */
export const LATE_FROM = 10;

/** Giờ dự kiến chỉ đúng cỡ đó: hiện tròn 5 phút. */
export const round5 = (min: number): number => Math.round(min / 5) * 5;

/** Giờ về tới Buôn Ma Thuột hay chỗ ngủ, tính từ điểm đang ở hoặc lúc rời điểm cuối. */
function homeAt({ stops, currentIndex, nowMin, homeMin }: Going, leftAt: number | undefined): number {
  const last = stops[stops.length - 1];
  const back = homeMin! - last.leaveMin;
  if (currentIndex !== null) {
    const at = stops[currentIndex];
    return round5(Math.max(nowMin, at.projectedStartMin + at.leaveMin - at.startMin) + back);
  }
  if (leftAt === undefined) return round5(homeMin!);
  // Giờ rời ghi sau nửa đêm theo đồng hồ.
  return round5((nowMin >= 1440 && leftAt < 720 ? leftAt + 1440 : leftAt) + back);
}

/** `name`: chữ to là tên một nơi, được xuống dòng. */
export interface Cap { label: string; big: string; sub: string; long?: boolean; name?: boolean }

/** Đã tới chỗ ngủ và hết điểm: không còn đường nào phải đi tối nay. */
export function asleep({ stops, nextIndex, currentIndex, to }: Going): boolean {
  const last = stops[stops.length - 1];
  return nextIndex === null && last?.id === to && (currentIndex === stops.length - 1 || !!last.done);
}

export function capOf(
  view: Going,
  preview: boolean | 'theo-lich',
  leftAt: number | undefined,
  nameOf: (id: string) => string = (id) => id,
): Cap {
  const { nextIndex, currentIndex, leaveByMin, lateMin, nowMin, onRoadEta, day, missed } = view;
  if (nextIndex === null) {
    if (asleep(view)) return { label: `Hết Ngày ${day}`, big: `Nghỉ ở ${nameOf(view.to)}`, sub: '', long: true, name: true };
    const done = missed.length ? 'Hết điểm phía sau' : `Xong Ngày ${day}`;
    const label = currentIndex === null ? done : `Điểm cuối Ngày ${day}`;
    const home = view.to === BMT_ORIGIN.id ? 'Buôn Ma Thuột' : nameOf(view.to);
    return { label, big: fmtClock(homeAt(view, leftAt)), sub: `về tới ${home}` };
  }
  const leave = fmtClock(leaveByMin!);
  if (preview) return { label: 'Rời đi lúc', big: leave, sub: preview === 'theo-lich' ? 'theo lịch' : 'giờ xuất phát' };
  if (onRoadEta !== null) {
    const sub = nowMin >= onRoadEta ? 'tới rồi thì chạm ô tròn' : 'đang trên đường';
    return { label: 'Tới nơi khoảng', big: fmtClock(arrivalOf(view)), sub };
  }
  if (lateMin >= LATE_FROM) {
    return { label: 'Trễ so với lịch', big: fmtMinutes(round5(lateMin)), sub: 'nên đi ngay', long: true };
  }
  if (nowMin >= leaveByMin!) return { label: 'Tới giờ rồi', big: leave, sub: 'nên đi ngay' };
  return { label: 'Rời đi lúc', big: leave, sub: `còn ${fmtMinutes(leaveByMin! - nowMin)} nữa` };
}

/** Điểm kế đã đóng, chưa mở, hoặc tới lúc `arrive` thì không còn đủ giờ chơi. */
function tightAt(view: Going, arrive: number): boolean {
  const open = view.nextOpen;
  const stop = view.stops[view.nextIndex!];
  return open?.state === 'dong' || (open?.state === 'mo' && open.until - arrive < stop.leaveMin - stop.startMin);
}

/**
 * Giờ tới điểm kế, một con số cho cả màn: đi đúng lịch, hoặc đi ngay khi đã trễ. Đang trên đường thì là giờ
 * tính từ lúc rời; quá giờ đó mà chuyện đóng cửa thành đáng lo thì tính từ bây giờ.
 */
export function arrivalOf(view: Going): number {
  const eta = view.onRoadEta;
  if (eta === null) return round5(Math.max(view.arriveMin!, view.stops[view.nextIndex!].startMin));
  const soonest = Math.max(eta, view.nowMin);
  return round5(tightAt(view, soonest) ? soonest : eta);
}

/** Có nên bày khối trễ không. */
export function needsWarning(view: Going): boolean {
  const open = view.nextOpen;
  const shut = open?.state === 'dong' && open.opensAt === undefined;
  if (view.lateMin < LATE_FROM && !shut && !view.savesFromClosing && !view.tourMissed) return false;
  if (view.dropToCatchUp || view.tourMissed) return true;
  // Đang lái thì chỉ xen vào khi có chuyện về giờ mở cửa.
  return view.onRoadEta === null || tightAt(view, arrivalOf(view));
}

export interface OpenLine { text: string; bad?: true }

/** Giờ mở cửa của điểm kế, nói theo lúc tới nơi. */
export function openLine(view: Going, place: Place): OpenLine {
  const open = view.nextOpen;
  // Tour chạy đúng giờ thì giờ đóng cửa của nơi đó làm tưởng tới muộn vẫn đi được.
  const { slot } = view.stops[view.nextIndex!];
  const tour = slot.endsWith('-sang') ? place.startsAt : slot.endsWith('-chieu') ? place.afternoonAt : undefined;
  if (tour && open?.state !== 'dong') return { text: `Tour bắt đầu lúc ${tour.replace(/^0/, '')}` };
  if (view.opensAt !== undefined && open?.state === 'mo') return { text: `Mở lúc ${fmtClock(view.opensAt)}` };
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
export function consequence(view: Going, nameOf: (id: string) => string): { lead: string; rest: string; bad: boolean } {
  const open = view.nextOpen;
  const arrive = arrivalOf(view);
  const at = `${nameOf(view.stops[view.nextIndex!].id)} lúc ${fmtClock(arrive)}`;
  // Tour hay nơi phía sau sắp đóng thì nói về nó, trừ khi chính điểm kế đã đóng hẳn.
  // Câu nói đúng thứ mà nút cứu; có cả tour lẫn nơi đóng cửa thì cái xảy ra trước đứng trước.
  if (!(open?.state === 'dong' && open.opensAt === undefined)) {
    const { tourMissed: tour, rescues } = view;
    const index = (id: string) => view.stops.findIndex((s) => s.id === id);
    const saved = view.savesFromClosing && !view.tour ? view.stops[index(rescues!)] : undefined;
    const shut = saved && `tới ${nameOf(saved.id)} lúc ${fmtClock(round5(saved.projectedStartMin))}`;
    const why = view.closesAt === undefined ? 'đã đóng cửa' : `đã đóng cửa ${fmtClock(view.closesAt)}`;
    if (tour && (!saved || index(tour.id) < index(saved.id))) {
      const rest = shut ? `Còn ${shut} thì ${why}.` : view.dropToCatchUp && !view.tour ? 'Các điểm sau cũng trễ theo.' : '';
      return { lead: `Cứ đi tiếp thì trễ tour lúc ${fmtClock(tour.at)}.`, rest, bad: false };
    }
    if (shut) return { lead: `Cứ đi tiếp thì ${shut}, ${why}.`, rest: '', bad: false };
  }
  if (open?.state === 'dong') {
    const why = open.closedAllDay ? 'hôm nay đóng cửa' : open.opensAt !== undefined ? 'chưa mở cửa' : 'đã đóng cửa';
    return { lead: `Tới ${at}, ${why}.`, rest: '', bad: true };
  }
  const lead = `Cứ đi tiếp thì tới ${at},`;
  const stop = view.stops[view.nextIndex!];
  const { sunsetMin } = stop;
  const dark = sunsetMin !== undefined && stop.projectedStartMin > sunsetMin ? `Tới nơi thì mặt trời đã lặn (${fmtClock(sunsetMin)}).` : '';
  if (open?.state !== 'mo' || open.until - arrive > 1440) {
    const rest = dark || (sunsetMin === undefined ? '' : `Vẫn kịp mặt trời lặn (${fmtClock(sunsetMin)}).`);
    return { lead: lead.slice(0, -1) + '.', rest, bad: false };
  }
  const left = open.until - arrive;
  const rest =
    left < stop.leaveMin - stop.startMin
      ? `chỉ còn ${fmtMinutes(left)} trước giờ đóng cửa ${fmtClock(open.until)}.`
      : `vẫn kịp trước giờ đóng cửa ${fmtClock(open.until)}.`;
  return { lead, rest: [rest, dark].filter(Boolean).join(' '), bad: false };
}
