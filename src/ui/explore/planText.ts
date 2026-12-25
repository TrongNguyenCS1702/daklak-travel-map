/** Chữ chỉ buổi trong lịch, theo bảng "Chữ trên giao diện". */
import type { Slot } from '../../data/types';
import type { DayNumber, SlotKey } from '../../lib/itinerary';

export const SLOT_NAME: Record<Slot, string> = { sang: 'sáng', trua: 'trưa', chieu: 'chiều', toi: 'tối' };
export type Where = SlotKey | 'unscheduled';

export const dayOf = (key: SlotKey) => Number(key[0]) as DayNumber;
const slotName = (key: SlotKey) => SLOT_NAME[key.slice(2) as Slot];

/** "Ngày 2, sáng" (nhãn trên thẻ). */
export const badgeText = (at: Where) => (at === 'unscheduled' ? 'Chưa xếp' : `Ngày ${dayOf(at)}, ${slotName(at)}`);
/** "Ngày 2, buổi sáng". */
export const slotText = (at: Where) =>
  at === 'unscheduled' ? 'mục Chưa xếp' : `Ngày ${dayOf(at)}, buổi ${slotName(at)}`;
