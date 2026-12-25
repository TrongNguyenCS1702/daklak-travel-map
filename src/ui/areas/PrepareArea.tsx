import { useRef } from 'react';
import { flushSync } from 'react-dom';
import type { DayNumber, Plan } from '../../lib/itinerary';
import { bookingTasks, packingItems, type ListKey } from '../../lib/prep';
import Budget from '../prep/Budget';
import Checklist from '../prep/Checklist';
import IcsButton from '../prep/IcsButton';
import TripForm, { DEFAULT_PEOPLE } from '../prep/TripForm';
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
  const { done, items, rows } = prep.state;
  const root = useRef<HTMLDivElement>(null);
  // Nút "Hoàn tác" biến mất khi bấm: đưa focus tới thứ vừa quay lại.
  const undo = () => {
    const target = prep.undo?.focus;
    flushSync(prep.applyUndo);
    if (target) root.current?.querySelector<HTMLElement>(target)?.focus();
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
          <IcsButton plan={plan} />
          <Weather plan={plan} onOpenGuide={onOpenGuide} />
          <p className="cbi-rieng" role="status">
            {prep.notSaved ? 'Máy này không cho lưu, đóng trang là mất phần này.' : 'Phần này chỉ lưu trên máy bạn, không đi kèm link chia sẻ.'}
          </p>
          <div className="cbi-cot">
            <div>
              <Checklist title="Cần đặt trước" unit="việc" addLabel="Thêm việc cần đặt" sectionId="dat-truoc" tasks={bookingTasks(plan)} {...list('dat')} />
              <Checklist title="Đồ mang theo" unit="món" addLabel="Thêm đồ mang theo" sectionId="do-mang-theo" tasks={packingItems(plan)} {...list('mang')} />
            </div>
            <div>
              <Budget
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
