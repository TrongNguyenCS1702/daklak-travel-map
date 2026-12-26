/** Cảnh báo nằm ngay dưới một điểm: giờ đóng cửa, lỡ hoàng hôn. */
import type { DayView } from '../../lib/dayView';
import type { DayNumber } from '../../lib/itinerary';
import { addBeforeSunset } from '../../lib/sunset';
import { itemName, movedText, useBoard } from './board';
import { fixLabel, warningText } from './dayText';
import { WarningBox } from './Warning';

export default function ItemWarnings({ id, day, view }: { id: string; day: DayNumber; view: DayView }) {
  const { plan, places, byId, canFix, move, remove, setSwapId, swapId } = useBoard();
  return (
    <>
      {view.warnings.map((w) => {
        if ((w.kind !== 'dong-cua' && w.kind !== 'mat-hoang-hon' && w.kind !== 'som-hoang-hon') || w.placeId !== id) return null;
        const text = warningText(w, plan, day, view.times.get(id));
        if (w.kind !== 'dong-cua') return <WarningBox key={w.kind} icon="mat-troi" text={text} />;
        const { fix } = w;
        const swappable = !!view.swaps.get(id)?.length;
        return (
          <WarningBox key={w.kind} heavy icon="canh-bao" text={text}>
            {canFix && (
              <>
                {fix && (
                  <button type="button" className="nut-nho bao__sua" onClick={() => move(id, addBeforeSunset(plan, id, fix, places), movedText(itemName(plan, byId, id), fix))}>
                    {fixLabel(w.slot, fix)}
                  </button>
                )}
                {swappable && (
                  <button type="button" className="nut-nho bao__sua" aria-expanded={swapId === id} onClick={() => setSwapId(swapId === id ? null : id)}>
                    Đổi chỗ tương tự
                  </button>
                )}
                {!fix && (
                  <button type="button" className="nut-nho bao__sua" onClick={() => remove(id)}>
                    Bỏ khỏi lịch
                  </button>
                )}
              </>
            )}
          </WarningBox>
        );
      })}
    </>
  );
}
