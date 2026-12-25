/** Chỗ trống của một buổi: một dòng thu gọn, hoặc khối gợi ý đang mở. */
import { useEffect, useRef, type ReactNode } from 'react';
import type { Gap } from '../../lib/dayView';
import { fmtMinutes } from '../../lib/format';
import { addToSlot } from '../../lib/itinerary';
import { insertIdea } from '../../lib/suggest';
import { slotText } from '../explore/planText';
import Icon from '../Icon';
import { addedText, useBoard } from './board';
import { ideaText, nearText } from './dayText';
import IdeaList, { type IdeaRow } from './IdeaList';

export interface GapBlockProps {
  day: number;
  gap?: Gap;
  /** Đang bày quán gần thay cho gợi ý. */
  near?: { placeId: string; driveMin: number }[];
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

  if (!open) {
    if (!gap?.ideas.length) return <>{addOwn}</>;
    const kind = gap.slot.endsWith('-trua') ? 'quán' : 'chỗ';
    return (
      <div className={`lap lap--gon lap--${day}`}>
        <button type="button" ref={line} className="nut-chu lap__dong" aria-expanded="false" onClick={() => onOpen(true)}>
          Còn {fmtMinutes(gap.freeMin)}: {gap.ideas.length} {kind} vừa giờ
          <Icon name="xuong" size={18} />
        </button>
        {addOwn}
      </div>
    );
  }

  const go = (id: string, next: typeof plan, slot: NonNullable<Gap['slot']>) => () => {
    add(id, next, addedText(byId.get(id)!.name, slot));
    onOpen(false);
  };
  const noonSlot = `${day}-trua` as Gap['slot'];
  const rows: IdeaRow[] = near
    ? near.flatMap((m) => {
        const place = byId.get(m.placeId);
        return place ? [{ place, meta: nearText(m.driveMin, place), onAdd: go(place.id, addToSlot(plan, place.id, noonSlot), noonSlot) }] : [];
      })
    : (gap?.ideas ?? []).flatMap((idea) => {
        const place = byId.get(idea.placeId);
        return place ? [{ place, meta: ideaText(idea, place), onAdd: go(place.id, insertIdea(plan, idea), idea.slot) }] : [];
      });
  const slot = gap?.slot ?? noonSlot;
  const noon = slot.endsWith('-trua');
  const empty = noon ? 'Chưa có quán đã xác minh trên đường này.' : `Không còn chỗ nào vừa ${fmtMinutes(gap?.freeMin ?? 0)} này.`;

  return (
    <div
      className={`lap lap--${day}`}
      role="group"
      aria-label={`${near ? 'Quán gần' : 'Gợi ý'} cho ${slotText(slot)}`}
      onKeyDown={(e) => {
        // Trong ô nhập, Esc là của ô đó.
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        refocus.current = true;
        onOpen(false);
      }}
    >
      <p className="lap__dan">{rows.length === 0 ? empty : near ? 'Gần chỗ bạn đang đứng lúc đó:' : 'Vừa chỗ trống này, ít phải vòng:'}</p>
      {rows.length > 0 && <IdeaList rows={rows} />}
      {addOwn}
    </div>
  );
}
