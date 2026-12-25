/** "Đổi chỗ tương tự": chỗ cùng loại vừa đúng buổi đó; bấm là thay, một bước hoàn tác. */
import { useEffect, useMemo, useRef } from 'react';
import { placeAt, removeFromPlan, type SlotKey } from '../../lib/itinerary';
import { ideasForSlot, insertIdea } from '../../lib/suggest';
import { itemName, useBoard } from './board';
import { ideaText, placeBefore } from './dayText';
import IdeaList, { type IdeaRow } from './IdeaList';

export default function SwapList({ id }: { id: string }) {
  const { plan, places, byId, drive, liked, add, setSwapId } = useBoard();
  const at = placeAt(plan, id) as SlotKey;
  const box = useRef<HTMLDivElement>(null);
  const ideas = useMemo(() => ideasForSlot(plan, at, { places, drive, liked }, { sameAs: id }), [plan.slots, plan.unscheduled, plan.days, plan.dayStart, plan.startDate, plan.custom, places, drive, liked, id, at]);
  useEffect(() => box.current?.focus(), []);
  const name = itemName(plan, byId, id);
  /** Đóng lại thì focus về tay nắm của mục. */
  const keep = () => {
    setSwapId(null);
    document.querySelector<HTMLElement>(`[data-handle="${id}"]`)?.focus();
  };
  const rows = ideas.flatMap((idea): IdeaRow[] => {
    const place = byId.get(idea.placeId);
    if (!place) return [];
    const swap = () => add(place.id, insertIdea(removeFromPlan(plan, id), idea), `Đã đổi ${name} sang ${place.name}.`);
    const before = placeBefore(removeFromPlan(plan, id), idea.slot, idea.index, byId);
    return [{ place, meta: ideaText(idea, place, before), onAdd: swap }];
  });
  return (
    <div
      className="doicho"
      ref={box}
      tabIndex={-1}
      role="group"
      aria-label={`Đổi chỗ tương tự ${name}`}
      data-nodrag
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        keep();
      }}
    >
      <p className="lap__dan">{rows.length ? `Thay ${name} bằng:` : 'Không có chỗ cùng loại nào vừa buổi này.'}</p>
      {rows.length > 0 && <IdeaList rows={rows} />}
      <button type="button" className="nut-chu" onClick={keep}>
        Giữ {name}
      </button>
    </div>
  );
}
