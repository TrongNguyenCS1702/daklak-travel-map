import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { DEFAULT_PEOPLE, type DayNumber, type Plan } from '../../lib/itinerary';
import { bookingTasks, packingItems, type ListKey } from '../../lib/prep';
import Budget from '../prep/Budget';
import Checklist from '../prep/Checklist';
import { useFolds, type FoldId } from '../prep/folds';
import IcsButton from '../prep/IcsButton';
import TripForm from '../prep/TripForm';
import UndoBar from '../prep/UndoBar';
import { usePrep } from '../prep/usePrep';
import Weather from '../prep/Weather';
import '../prep/prep.css';
import './wide.css';

export interface PrepareAreaProps {
  plan: Plan;
  onChangePlan: (plan: Plan, message: string) => boolean | void;
  onOpenPlace: (id: string) => void;
  onOpenGuide: (sectionId: string) => void;
  onOpenDay: (day: DayNumber) => void;
}

/** Khu Chuẩn bị: ngày đi, thời tiết, đặt trước, đồ mang theo, chi phí. */
export default function PrepareArea({ plan, onChangePlan, onOpenPlace, onOpenGuide, onOpenDay }: PrepareAreaProps) {
  const prep = usePrep();
  const { folds, setFold } = useFolds();
  const fold = (id: FoldId) => ({ fold: id, open: folds[id], onFold: () => setFold(id, !folds[id]) });
  const { done, items, rows } = prep.state;
  const root = useRef<HTMLDivElement>(null);
  // Nút "Hoàn tác" biến mất khi bấm: đưa focus tới thứ vừa quay lại.
  const undo = () => {
    const target = prep.undo?.focus;
    flushSync(prep.applyUndo);
    const el = target ? root.current?.querySelector<HTMLElement>(target) : null;
    // Thứ vừa quay lại nằm trong phần đang đóng thì mở ra.
    const id = el?.closest<HTMLElement>('[data-fold]')?.dataset.fold as FoldId | undefined;
    if (id && !folds[id]) flushSync(() => setFold(id, true));
    el?.focus();
  };
  const list = (key: ListKey) => ({
    own: items.filter((x) => x.list === key),
    done,
    onToggle: prep.toggle,
    onAdd: (text: string) => prep.addItem(key, text),
    onRename: prep.renameItem,
    onRemove: prep.removeItem,
    onOpenPlace,
    onOpenGuide,
  });

  return (
    <div className="khu">
      <div className="khu__cuon khu__trang">
        <div className="cbi" ref={root}>
          <h2 className="khu__ten" tabIndex={-1}>Chuẩn bị</h2>
          <TripForm plan={plan} onChangePlan={onChangePlan} onOpenPlace={onOpenPlace} onOpenDay={onOpenDay} />
          {plan.startDate && <IcsButton plan={plan} />}
          <Weather plan={plan} onOpenGuide={onOpenGuide} />
          <p className="cbi-rieng" role="status">
            {prep.notSaved ? 'Máy này không cho lưu, đóng trang là mất phần này.' : 'Phần này chỉ lưu trên máy bạn, không đi kèm link chia sẻ.'}
          </p>
          <div className="cbi-cot">
            <div>
              <Checklist {...fold('dat')} title="Cần đặt trước" unit="việc" addLabel="Thêm việc cần đặt" sectionId="dat-truoc" tasks={bookingTasks(plan)} {...list('dat')} />
              <Checklist {...fold('mang')} title="Đồ mang theo" unit="món" addLabel="Thêm đồ mang theo" sectionId="do-mang-theo" tasks={packingItems(plan)} {...list('mang')} />
            </div>
            <div>
              <Budget
                open={folds.phi}
                onFold={() => setFold('phi', !folds.phi)}
                plan={plan}
                people={plan.people ?? DEFAULT_PEOPLE}
                rows={rows}
                ride={prep.state.xe}
                gone={prep.state.bo}
                onRide={prep.setRide}
                onAdd={prep.addRow}
                onEdit={prep.editRow}
                onRemove={prep.removeRow}
                onOpenGuide={onOpenGuide}
              />
            </div>
          </div>
          <UndoBar undo={prep.undo} onUndo={undo} onDismiss={prep.dismissUndo} />
        </div>
      </div>
    </div>
  );
}
