import { useState, type FormEvent } from 'react';
import type { Slot } from '../../data/types';
import type { CustomItem, SlotKey } from '../../lib/itinerary';
import { fmtMinutes } from '../../lib/format';
import { SLOT_NAME } from '../explore/planText';

const DURATIONS = [15, 30, 45, 60, 75, 90, 120, 180, 240];

export interface CustomItemFormProps {
  initial?: CustomItem;
  submitLabel: string;
  /** Các buổi chọn được, và buổi chọn sẵn; không có là việc đã nằm trong lịch. */
  slots?: SlotKey[];
  slot?: SlotKey;
  onSubmit: (item: CustomItem, slot?: SlotKey) => void;
  onCancel: () => void;
  error?: string;
}

/** Tên và thời gian của một hoạt động riêng (ăn trưa, trả phòng…). */
export default function CustomItemForm({ initial, submitLabel, slots, slot, onSubmit, onCancel, error }: CustomItemFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [min, setMin] = useState(initial?.durationMin ?? 60);
  const [at, setAt] = useState(slot);
  const options = DURATIONS.includes(min) ? DURATIONS : [...DURATIONS, min].sort((a, b) => a - b);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (title.trim()) onSubmit({ title, durationMin: min }, at);
  };
  return (
    <form className="viec" onSubmit={submit} onKeyDown={(e) => {
      if (e.key !== 'Escape') return;
      // Đánh dấu đã xử lý: menu của dòng không đóng theo.
      e.preventDefault();
      onCancel();
    }}>
      <label className="viec__ten">
        Tên việc
        <input value={title} maxLength={80} autoFocus placeholder="Ăn trưa, trả phòng…" onChange={(e) => setTitle(e.target.value)} />
      </label>
      {slots && (
        <label>
          Buổi
          <select value={at} onChange={(e) => setAt(e.target.value as SlotKey)}>
            {slots.map((k) => (
              <option key={k} value={k}>
                {SLOT_NAME[k.slice(2) as Slot]}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Thời gian
        <select value={min} onChange={(e) => setMin(Number(e.target.value))}>
          {options.map((m) => (
            <option key={m} value={m}>
              {fmtMinutes(m)}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="btn btn--primary" disabled={!title.trim()}>
        {submitLabel}
      </button>
      <button type="button" className="nut-chu" onClick={onCancel}>
        Huỷ
      </button>
      {error && (
        <p className="viec__loi" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
