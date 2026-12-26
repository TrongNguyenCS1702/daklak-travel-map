/** Nút "Thêm việc riêng" ở cuối mỗi ngày; chọn buổi ngay trong mẫu nhập. */
import { useEffect, useRef, useState } from 'react';
import { addCustom, MAX_CUSTOM, type SlotKey } from '../../lib/itinerary';
import { endIndex } from '../../lib/sunset';
import { slotLoad } from '../../lib/timeline';
import { slotText } from '../explore/planText';
import Icon from '../Icon';
import { useBoard } from './board';
import CustomItemForm from './CustomItemForm';

export default function AddOwn({ slots }: { slots: SlotKey[] }) {
  const { plan, places, drive, edit } = useBoard();
  /** Buổi mở sẵn; null là chưa mở mẫu. */
  const [adding, setAdding] = useState<SlotKey | null>(null);
  const [full, setFull] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const wasAdding = useRef(false);
  // Đóng mẫu thì focus về nút đã mở nó.
  useEffect(() => {
    if (!adding && wasAdding.current) button.current?.focus();
    wasAdding.current = !!adding;
  }, [adding]);
  const close = () => {
    setAdding(null);
    setFull(false);
  };
  /** Buổi còn rộng nhất; bằng nhau thì buổi sớm hơn. */
  const widest = () => {
    const free = (k: SlotKey) => {
      const load = slotLoad(plan, k, places, drive);
      return load.capacityMin - load.usedMin;
    };
    return slots.reduce((best, k) => (free(k) > free(best) ? k : best));
  };

  if (!adding) {
    return (
      <button type="button" ref={button} className="nut-chu ngay__them" onClick={() => setAdding(widest())}>
        <Icon name="cong" size={20} />
        Thêm việc riêng
      </button>
    );
  }
  return (
    <CustomItemForm
      submitLabel="Thêm"
      slots={slots}
      slot={adding}
      error={full && Object.keys(plan.custom).length >= MAX_CUSTOM ? `Đã đủ ${MAX_CUSTOM} việc riêng. Bỏ bớt một việc rồi thêm.` : undefined}
      onCancel={close}
      onSubmit={(item, slot) => {
        const next = addCustom(plan, slot!, item, endIndex(plan, slot!, places));
        // Không thêm được (đầy, hoặc đang chỉ xem) thì giữ nguyên chữ đã gõ.
        if (next === plan) return setFull(true);
        if (edit(next, `Đã thêm ${item.title.trim()} vào ${slotText(slot!)}.`)) close();
      }}
    />
  );
}
