/** Câu chữ của một cảnh báo trong ngày; bảng lịch và bản in cùng dùng. */
import type { DayWarning } from './daySummary';
import { fmtMinutes } from './format';
import type { DayNumber, Plan } from './itinerary';
import { fmtClock, type TimelineEntry } from './timeline';
import { dayDate } from './tripDate';

export interface WarningText { title: string; detail?: string }

const WEEKDAY = ['Chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy'];

export function warningText(w: DayWarning, plan: Plan, day: DayNumber, time?: TimelineEntry): WarningText {
  if (w.kind === 'lai-nhieu') return { title: `Lái ${fmtMinutes(w.driveMin)} trong ngày.`, detail: 'Nên có hai người thay nhau.' };
  if (w.kind === 'qua-gio') return { title: `Quá ${fmtMinutes(w.overMin)}.`, detail: 'Bỏ một điểm hoặc rút ngắn.' };
  if (w.kind === 'mat-hoang-hon') {
    const early = Math.ceil((w.startMin - w.sunsetMin) / 5) * 5;
    return { title: `Tới sau khi mặt trời lặn (${fmtClock(w.sunsetMin)}).`, detail: `Đi sớm hơn ${fmtMinutes(early)} mới kịp.` };
  }
  if (w.kind === 'som-hoang-hon') return { title: 'Đưa xuống cuối buổi chiều', detail: `để kịp mặt trời lặn (${fmtClock(w.sunsetMin)}).` };
  const arrive = time ? `bạn tới ${fmtClock(time.startMin)}.` : undefined;
  if (w.closedAllDay) {
    const date = dayDate(plan, day);
    return date
      ? { title: `Nghỉ ${WEEKDAY[date.getDay()]}.`, detail: 'Đổi sang ngày khác mới vào được.' }
      : { title: 'Ngày nào cũng không mở cửa.' };
  }
  if (w.opensAt !== undefined) return { title: `Mở lúc ${fmtClock(w.opensAt)},`, detail: arrive };
  if (w.closedSince !== undefined) return { title: `Đóng cửa từ ${fmtClock(w.closedSince)},`, detail: arrive };
  if (w.closesAt !== undefined) {
    return { title: `Đóng cửa lúc ${fmtClock(w.closesAt)},`, detail: time && `bạn định ở tới ${fmtClock(time.leaveMin)}.` };
  }
  return { title: 'Giờ mở cửa mỗi ngày một khác.', detail: 'Chọn ngày đi để biết chắc.' };
}
