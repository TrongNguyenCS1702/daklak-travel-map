/** Câu chữ của phần gộp: mỗi chỗ khác nhau một câu, và câu báo sau khi gộp. */
import { PLACES } from '../../data/places';
import { placeAt, type DayLength, type Plan, type SlotKey } from '../../lib/itinerary';
import type { PlanChange } from '../../lib/mergePlans';
import { shortName } from '../../map/clusters';
import { dayOf, SLOT_NAME } from '../explore/planText';

const nameOf = (c: PlanChange) => c.title ?? shortName(PLACES.find((p) => p.id === c.id)?.name ?? c.id);
const when = (key: SlotKey) => `${SLOT_NAME[key.slice(2) as keyof typeof SLOT_NAME]} Ngày ${dayOf(key)}`;

/** "Ngày 1 chiều", cho câu chuyển từ đâu sang đâu. */
const dayFirst = (key: SlotKey) => `Ngày ${dayOf(key)} ${SLOT_NAME[key.slice(2) as keyof typeof SLOT_NAME]}`;

export function changeText(c: PlanChange, days: DayLength): string {
  if (c.kind === 'ghi') return `Bạn kia ghi ở ${nameOf(c)}: "${c.note}"`;
  if (c.kind === 'bo') return `Bạn kia bỏ ${nameOf(c)}`;
  if (c.beyond) {
    const day = dayOf(c.beyond);
    const where = day > Math.ceil(days) ? `Ngày ${day}` : when(c.beyond);
    return `Bạn kia ${c.kind === 'them' ? `thêm ${nameOf(c)} ở` : `chuyển ${nameOf(c)} sang`} ${where} (chuyến của bạn không có), sẽ vào Chưa xếp`;
  }
  if (c.kind === 'doi') return `Bạn kia chuyển ${nameOf(c)}${c.from ? ` từ ${dayFirst(c.from)}` : ''} sang ${c.to ? dayFirst(c.to) : 'Chưa xếp'}`;
  return `Bạn kia thêm ${nameOf(c)}${c.to ? `, ${when(c.to)}` : ' vào Chưa xếp'}`;
}

/** `changes` là những dòng đã tích; nói thêm mục nào định vào một buổi mà buổi đó hết chỗ. */
export function mergedText(changes: PlanChange[], merged: Plan): string {
  const full = changes.filter((c) => (c.kind === 'them' || c.kind === 'doi') && c.to !== null && placeAt(merged, c.id) === 'unscheduled').map(nameOf);
  return `Đã gộp ${changes.length} thay đổi.${full.length ? ` ${full.join(', ')} vào Chưa xếp vì buổi đã đầy.` : ''}`;
}
