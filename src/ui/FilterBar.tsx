import type { Category } from '../data/types';

export type FilterValue = Category | 'all';

const OPTIONS: { value: FilterValue; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'thien-nhien', label: 'Thiên nhiên' },
  { value: 'buon-lang', label: 'Buôn làng' },
  { value: 'an-uong', label: 'Ăn uống' },
  { value: 'ca-phe', label: 'Cà phê' },
  { value: 'luu-tru', label: 'Nghỉ' },
];

export interface FilterBarProps {
  value: FilterValue;
  onChange: (v: FilterValue) => void;
  onOpenCulture: () => void;
}

export default function FilterBar({ value, onChange, onOpenCulture }: FilterBarProps) {
  return (
    <div className="filterbar" role="group" aria-label="Lọc địa điểm theo loại">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          className={`chip${value === o.value ? ' chip--on' : ''}`}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
      <button type="button" className="chip chip--culture" onClick={onOpenCulture}>
        Văn hóa 📖
      </button>
    </div>
  );
}
