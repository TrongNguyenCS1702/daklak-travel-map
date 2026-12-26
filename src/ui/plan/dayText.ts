/** Câu chữ của một ngày: tóm tắt, cảnh báo, gợi ý, sắp lại. Chỉ nói số đã tính, không đoán. */
import type { DaySummary, DayWarning } from '../../lib/daySummary';
import { fmtMinutes } from '../../lib/format';
import { hasClosingTime, stayText } from '../../lib/placeText';
import { byBoat } from '../../lib/travelText';
import { activeSlotKeys, isCustom, type DayNumber, type Plan, type SlotKey } from '../../lib/itinerary';
import type { FillIdea } from '../../lib/suggest';
import { fmtClock, type TimelineEntry } from '../../lib/timeline';
import { dayDate } from '../../lib/tripDate';
import type { Place } from '../../data/types';
import { SLOT_NAME } from '../explore/planText';

const slotWord = (key: SlotKey) => SLOT_NAME[key.slice(2) as keyof typeof SLOT_NAME];
const dong = (n: number) => n.toLocaleString('vi-VN');

/** Không mục nào có giá thì không nói gì về tiền. */
export function costText(cost: DaySummary['cost']): string {
  if (!cost) return '';
  const missing = cost.missing.length ? `, ${cost.missing.length} chỗ chưa có giá` : '';
  const range = cost.from === cost.to ? dong(cost.to) : `${dong(cost.from)}–${dong(cost.to)}`;
  return cost.to === 0 ? `Vé và món: miễn phí${missing}.` : `Vé và món khoảng ${range} đ một người${missing}.`;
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

const hoursNote = (place: Place) =>
  place.open ? (place.singleSource ? ' Giờ mở: một nguồn.' : '') : hasClosingTime(place) ? ' Chưa rõ giờ mở.' : '';

/** "ăn 45 phút"; chỗ ngủ không bao giờ được gợi ý nên luôn có chữ. */
const stay = (place: Place) => stayText(place) ?? '';

export function ideaText(idea: FillIdea, place: Place, from?: Place): string {
  const boat = byBoat(from, place);
  const way = place.board ? 'Đi' : 'Lái';
  const detour = idea.addedDriveMin > 0 ? `${way} thêm ${fmtMinutes(idea.addedDriveMin)}${boat ? ', gồm thuyền' : ''}` : 'Không phải vòng';
  return `${detour}, đến nơi ${fmtClock(idea.startMin)}, ${stay(place)}.${hoursNote(place)}`;
}

/** Điểm đứng ngay trước chỗ chèn trong ngày, để biết chặng tới đó có đi thuyền không. */
export function placeBefore(plan: Plan, slot: SlotKey, index: number, byId: Map<string, Place>): Place | undefined {
  return activeSlotKeys(plan.days)
    .filter((k) => k[0] === slot[0])
    .flatMap((k, i, keys) => (i < keys.indexOf(slot) ? (plan.slots[k] ?? []) : k === slot ? (plan.slots[k] ?? []).slice(0, index) : []))
    .flatMap((id) => byId.get(id) ?? [])
    .pop();
}

export const nearText = (driveMin: number, place: Place, from?: Place) => {
  const boat = byBoat(from, place);
  return `${boat || place.board ? 'Đi' : 'Lái'} ${fmtMinutes(driveMin)}${boat ? ' gồm thuyền' : ''}, ${stay(place)}.${hoursNote(place)}`;
};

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
