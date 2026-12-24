import { useState, type FormEvent } from 'react';
import type { CustomItem } from '../../lib/itinerary';
import { fmtMinutes } from '../../lib/format';

const DURATIONS = [15, 30, 45, 60, 75, 90, 120, 180, 240];

export interface CustomItemFormProps {
  initial?: CustomItem;
  submitLabel: string;
  onSubmit: (item: CustomItem) => void;
  onCancel: () => void;
  error?: string;
}

/** Tên và thời gian của một hoạt động riêng (ăn trưa, trả phòng…). */
export default function CustomItemForm({ initial, submitLabel, onSubmit, onCancel, error }: CustomItemFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [min, setMin] = useState(initial?.durationMin ?? 60);
  const options = DURATIONS.includes(min) ? DURATIONS : [...DURATIONS, min].sort((a, b) => a - b);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (title.trim()) onSubmit({ title, durationMin: min });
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
