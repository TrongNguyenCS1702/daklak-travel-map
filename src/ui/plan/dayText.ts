/** Câu chữ của một ngày: tóm tắt, cảnh báo, gợi ý, sắp lại. Chỉ nói số đã tính, không đoán. */
import type { DaySummary } from '../../lib/daySummary';
import { fmtMinutes } from '../../lib/format';
import { warningText, type WarningText } from '../../lib/warningText';
import { hasClosingTime, stayText } from '../../lib/placeText';
import { byBoat } from '../../lib/travelText';
import { activeSlotKeys, isCustom, type DayNumber, type Plan, type SlotKey } from '../../lib/itinerary';
import type { FillIdea } from '../../lib/suggest';
import { fmtClock, type TimelineEntry } from '../../lib/timeline';
import type { Place } from '../../data/types';
import { SLOT_NAME } from '../explore/planText';

const slotWord = (key: SlotKey) => SLOT_NAME[key.slice(2) as keyof typeof SLOT_NAME];
const dong = (n: number) => n.toLocaleString('vi-VN');

const unpriced = (n: number) => (n ? `Chưa có giá cho ${n} chỗ.` : '');

/** `stops`: số nơi phải trả tiền trong ngày, dùng khi không nơi nào có giá (`cost` là null). */
export function costText(cost: DaySummary['cost'], stops = 0): string {
  if (!cost) return unpriced(stops);
  // Chỉ nói miễn phí khi mọi điểm trong ngày đều chắc là miễn phí.
  if (cost.to === 0) return unpriced(cost.missing.length) || 'Vé và món: miễn phí.';
  const missing = cost.missing.length ? `, ${cost.missing.length} chỗ chưa có giá` : '';
  const range = cost.from === cost.to ? dong(cost.to) : `${dong(cost.from)}–${dong(cost.to)}`;
  return `Vé và món khoảng ${range} đ một người${missing}.`;
}

export { warningText, type WarningText };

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
