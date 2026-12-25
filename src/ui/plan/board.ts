/** Những thứ mọi phần của bảng lịch cùng cần, và chữ chỉ chỗ trong lịch. */
import { createContext, useContext } from 'react';
import type { Place } from '../../data/types';
import { isCustom, type Plan, type SlotKey } from '../../lib/itinerary';
import { slotText, type Where } from '../explore/planText';
import type { DragState } from './useDragItem';

export interface Board {
  plan: Plan;
  places: Place[];
  byId: Map<string, Place>;
  drive: (a: string, b: string) => number;
  /** Đổi lịch kèm câu báo; `key` là thay đổi gõ dần. Trả về false nếu không được đổi. */
  edit: (next: Plan, label: string, key?: string) => boolean;
  /** Đổi chỗ một mục rồi đi theo nó: sang đúng ngày, giữ focus. */
  move: (id: string, next: Plan, label: string) => void;
  remove: (id: string) => void;
  openPlace: (id: string) => void;
  openGuide?: (id: 'an-gi') => void;
  /** Dời bản đồ tới điểm của dòng đang chạm. */
  focusPlace: (id: string) => void;
  /** Đưa một chỗ gợi ý vào lịch rồi đứng ngay ở dòng mới. */
  add: (id: string, next: Plan, label: string) => void;
  /** Dòng vừa thêm từ gợi ý. */
  added: string | null;
  /** Mục đang chọn chỗ thay. */
  swapId: string | null;
  setSwapId: (id: string | null) => void;
  /** Chỗ nhận focus sau khi lịch vẽ lại. */
  focusAfter: (selector: string) => void;
  liked: ReadonlySet<string>;
  /** Lịch được gửi tới, chưa nhận: chỉ xem. */
  readOnly: boolean;
  /** Cảnh báo có kèm nút sửa không (không, khi chỉ xem hay đang xem thử). */
  canFix: boolean;
  /** Mở lớp chọn buổi cho một địa điểm. */
  pickSlot: (place: Place) => void;
  openId: string | null;
  setOpenId: (id: string | null) => void;
  drag: DragState | null;
  startDrag: (e: React.PointerEvent, id: string) => void;
  /** Cú bấm này là đuôi của một lần kéo, không tính. */
  wasDragged: () => boolean;
}

export const BoardContext = createContext<Board | null>(null);
export const useBoard = () => useContext(BoardContext)!;

export const itemName = (plan: Plan, byId: Map<string, Place>, id: string): string =>
  isCustom(plan, id) ? plan.custom[id].title : (byId.get(id)?.name ?? id);

export const movedText = (name: string, to: Where) =>
  to === 'unscheduled' ? `Đã chuyển ${name} vào mục Chưa xếp.` : `Đã chuyển ${name} sang ${slotText(to)}.`;

export const addedText = (name: string, to: SlotKey) => `Đã thêm ${name} vào ${slotText(to)}.`;

export const removedText = (name: string, from: Where) =>
  `Đã bỏ ${name} khỏi ${from === 'unscheduled' ? 'mục Chưa xếp' : `Ngày ${from[0]}`}.`;

export const planSize = (plan: Plan): number =>
  Object.values(plan.slots).reduce((n, l) => n + (l?.length ?? 0), 0) + plan.unscheduled.length;

export const dayCount = (plan: Plan): number => (plan.days === 2 ? 2 : 3);

export const daysText = (days: number): string => `${String(days).replace('.', ',')} ngày`;

export type { SlotKey };
