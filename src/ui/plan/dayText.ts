/** Câu chữ của một ngày: tóm tắt, cảnh báo, gợi ý, sắp lại. Chỉ nói số đã tính, không đoán. */
import type { DaySummary, DayWarning } from '../../lib/daySummary';
import { fmtMinutes } from '../../lib/format';
import { activeSlotKeys, isCustom, type DayNumber, type Plan, type SlotKey } from '../../lib/itinerary';
import type { FillIdea } from '../../lib/suggest';
import { fmtClock, type TimelineEntry } from '../../lib/timeline';
import { dayDate } from '../../lib/tripDate';
import type { Place } from '../../data/types';
import { SLOT_NAME } from '../explore/planText';

const slotWord = (key: SlotKey) => SLOT_NAME[key.slice(2) as keyof typeof SLOT_NAME];
const thousands = (n: number) => (n / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 0 });

/** "40–50 nghìn". */
export const moneyRange = (from: number, to: number) =>
  from === to ? `${thousands(to)} nghìn` : `${thousands(from)}–${thousands(to)} nghìn`;

export function costText(cost: DaySummary['cost']): string {
  if (!cost) return 'Chưa có giá cho mục nào.';
  const missing = cost.missing.length ? `, ${cost.missing.length} mục chưa có giá` : '';
  return cost.to === 0 ? `Vé và ăn: miễn phí${missing}.` : `Vé và ăn khoảng ${moneyRange(cost.from, cost.to)} một người${missing}.`;
}

export interface WarningText { title: string; detail?: string }

const WEEKDAY = ['Chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy'];

export function warningText(w: DayWarning, plan: Plan, day: DayNumber, time?: TimelineEntry): WarningText {
  if (w.kind === 'lai-nhieu') return { title: `Lái ${fmtMinutes(w.driveMin)} trong ngày.`, detail: 'Nên có hai người thay nhau.' };
  if (w.kind === 'qua-gio') return { title: `Quá ${fmtMinutes(w.overMin)}.`, detail: 'Bỏ một điểm hoặc rút ngắn.' };
  if (w.kind === 'mat-hoang-hon') {
    const early = Math.ceil((w.startMin - w.sunsetMin) / 5) * 5;
    return { title: `Tới sau khi mặt trời lặn (${fmtClock(w.sunsetMin)}).`, detail: `Đi sớm hơn ${fmtMinutes(early)} mới kịp.` };
  }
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

/** "Chuyển sang chiều"; khác ngày thì nói cả ngày. */
export const fixLabel = (from: SlotKey, to: SlotKey) =>
  from[0] === to[0] ? `Chuyển sang ${slotWord(to)}` : `Chuyển sang Ngày ${to[0]}, ${slotWord(to)}`;

const stay = (place: Place) =>
  `${place.category === 'an-uong' ? 'ăn' : place.category === 'ca-phe' ? 'ngồi' : 'chơi'} ${fmtMinutes(place.durationMin)}`;

const hoursNote = (place: Place) => (!place.open ? ' Chưa rõ giờ mở.' : place.singleSource ? ' Giờ mở: một nguồn.' : '');

export function ideaText(idea: FillIdea, place: Place): string {
  const detour = idea.addedDriveMin > 0 ? `Lái thêm ${fmtMinutes(idea.addedDriveMin)}` : 'Không phải vòng';
  return `${detour}, tới ${fmtClock(idea.startMin)}, ${stay(place)}.${hoursNote(place)}`;
}

export const nearText = (driveMin: number, place: Place) => `Lái ${fmtMinutes(driveMin)}, ${stay(place)}.${hoursNote(place)}`;

/** Đổi gì khi sắp lại: thứ tự mới của từng buổi có đổi. */
export function reorderText(before: Plan, after: Plan, day: DayNumber, name: (id: string) => string): string {
  const changed = activeSlotKeys(before.days)
    .filter((k) => k.startsWith(`${day}-`) && String(before.slots[k]) !== String(after.slots[k]))
    .map((k) => {
      const [first, ...rest] = after.slots[k]!.filter((id) => !isCustom(after, id)).map(name);
      return { slot: slotWord(k), order: `đi ${first} trước, rồi ${rest.join(', rồi ')}` };
    });
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  return changed.length === 1
    ? cap(changed[0].order)
    : changed.map((c) => `${cap(c.slot)}: ${c.order}`).join('. ');
}
