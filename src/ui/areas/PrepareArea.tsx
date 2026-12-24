import type { DayNumber, Plan } from '../../lib/itinerary';
import { bookingTasks, packingItems, type ListKey } from '../../lib/prep';
import Budget from '../prep/Budget';
import Checklist from '../prep/Checklist';
import TripForm, { DEFAULT_PEOPLE } from '../prep/TripForm';
import UndoBar from '../prep/UndoBar';
import { usePrep } from '../prep/usePrep';
import Weather from '../prep/Weather';
import '../prep/prep.css';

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
        <div className="cbi">
          <h2 className="khu__ten">Chuẩn bị</h2>
          <TripForm plan={plan} onChangePlan={onChangePlan} onOpenPlace={onOpenPlace} onOpenDay={onOpenDay} />
          <Weather plan={plan} onOpenGuide={onOpenGuide} />
          <p className="cbi-rieng">Phần này chỉ lưu trên máy bạn, không đi kèm link chia sẻ.</p>
          <Checklist title="Cần đặt trước" unit="việc" addLabel="Thêm việc cần đặt" sectionId="dat-truoc" tasks={bookingTasks(plan)} {...list('dat')} />
          <Checklist title="Đồ mang theo" unit="món" addLabel="Thêm đồ mang theo" sectionId="do-mang-theo" tasks={packingItems(plan)} {...list('mang')} />
          <Budget plan={plan} people={plan.people ?? DEFAULT_PEOPLE} rows={rows} onAdd={prep.addRow} onEdit={prep.editRow} onRemove={prep.removeRow} />
          <UndoBar undo={prep.undo} onUndo={prep.applyUndo} onDismiss={prep.dismissUndo} />
        </div>
      </div>
    </div>
  );
}
