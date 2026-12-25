import type { KeyboardEvent } from 'react';

export interface SegmentedProps<T> {
  /** id của câu hỏi đặt tên cho nhóm. */
  labelledBy: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Nút chọn đoạn: một `radiogroup`, Tab vào ô đang chọn, mũi tên đổi ô. */
export default function Segmented<T extends string | number>({ labelledBy, options, value, onChange }: SegmentedProps<T>) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = STEP[e.key];
    if (!step) return;
    e.preventDefault();
    const at = (options.findIndex((o) => o.value === value) + step + options.length) % options.length;
    onChange(options[at].value);
    e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[at].focus();
  };
  return (
    <div className="doan" role="radiogroup" aria-labelledby={labelledBy} onKeyDown={onKeyDown}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
