/** Chỗ trống của một buổi: một dòng thu gọn, hoặc khối gợi ý đang mở. */
import { useEffect, useRef, type ReactNode } from 'react';
import type { Place } from '../../data/types';
import type { Gap } from '../../lib/dayView';
import { fmtMinutes } from '../../lib/format';
import { addToSlot } from '../../lib/itinerary';
import { insertIdea } from '../../lib/suggest';
import { slotText } from '../explore/planText';
import Icon from '../Icon';
import { addedText, useBoard } from './board';
import { ideaText, nearText, placeBefore } from './dayText';
import IdeaList, { type IdeaRow } from './IdeaList';

export interface GapBlockProps {
  day: number;
  gap?: Gap;
  /** Đang bày quán gần thay cho gợi ý. */
  near?: { placeId: string; driveMin: number; from?: Place }[];
  open: boolean;
  onOpen: (open: boolean) => void;
  /** Nút thêm việc riêng, hay ô nhập đang mở. */
  addOwn: ReactNode;
}

export default function GapBlock({ day, gap, near, open, onOpen, addOwn }: GapBlockProps) {
  const { plan, byId, add } = useBoard();
  const line = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  useEffect(() => {
    if (!open && refocus.current) line.current?.focus();
    refocus.current = false;
  }, [open]);

  const go = (id: string, next: typeof plan, slot: NonNullable<Gap['slot']>) => () => {
    add(id, next, addedText(byId.get(id)!.name, slot));
    onOpen(false);
  };
  const noonSlot = `${day}-trua` as Gap['slot'];
  const rows: IdeaRow[] = near
    ? near.flatMap((m) => {
        const place = byId.get(m.placeId);
        return place ? [{ place, meta: nearText(m.driveMin, place, m.from), onAdd: go(place.id, addToSlot(plan, place.id, noonSlot), noonSlot) }] : [];
      })
    : (gap?.ideas ?? []).flatMap((idea) => {
        const place = byId.get(idea.placeId);
        return place ? [{ place, meta: ideaText(idea, place, placeBefore(plan, idea.slot, idea.index, byId)), onAdd: go(place.id, insertIdea(plan, idea), idea.slot) }] : [];
      });
  const slot = gap?.slot ?? noonSlot;
  const noon = slot.endsWith('-trua');
  const empty = noon ? 'Chưa có quán đã xác minh trên đường này.' : `Không còn chỗ nào vừa ${fmtMinutes(gap?.freeMin ?? 0)} này.`;

  const kind = slot.endsWith('-trua') ? 'quán' : 'chỗ';
  const collapsed = !open && !!gap?.ideas.length;

  // Một khung cho cả ba dáng: ô việc riêng đang gõ dở không bị dựng lại khi khối đóng mở.
  return (
    <div
      className={open ? `lap lap--${day}` : collapsed ? `lap lap--gon lap--${day}` : undefined}
      role={open ? 'group' : undefined}
      aria-label={open ? `${near ? 'Quán gần' : 'Gợi ý'} cho ${slotText(slot)}` : undefined}
      onKeyDown={(e) => {
        // Trong ô nhập, Esc là của ô đó.
        if (!open || e.key !== 'Escape' || e.defaultPrevented) return;
        // Danh sách quán gần mở từ nút trên đầu buổi: về lại đó.
        if (near) e.currentTarget.closest('[data-drop]')?.querySelector<HTMLElement>('.buoi__an')?.focus();
        else refocus.current = true;
        onOpen(false);
      }}
    >
      {open ? (
        <div className="lap__than">
          <p className="lap__dan">{rows.length === 0 ? empty : near ? 'Gần chỗ bạn đang đứng lúc đó:' : kind === 'quán' ? 'Quán cho bữa trưa, ưu tiên gần chỗ bạn:' : 'Vừa chỗ trống này, ít phải vòng:'}</p>
          {rows.length > 0 && <IdeaList rows={rows} />}
        </div>
      ) : collapsed ? (
        <button type="button" ref={line} className="nut-chu lap__dong" aria-expanded="false" onClick={() => onOpen(true)}>
          Còn {fmtMinutes(gap!.freeMin)}: {gap!.ideas.length} {kind} vừa giờ
          <Icon name="xuong" size={18} />
        </button>
      ) : null}
      {addOwn}
    </div>
  );
}
