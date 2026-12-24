import { useState } from 'react';
import { formatMoney, parseMoney, resolveSuggestion, rowAmount, SUGGESTIONS, type BudgetRow } from '../../lib/budget';
import { MAX_NAME } from '../../lib/prep';
import Icon from '../Icon';

export type RowPatch = Partial<Pick<BudgetRow, 'name' | 'amount' | 'per'>>;

interface Props {
  row: BudgetRow;
  index: number;
  people: number;
  onEdit: (patch: RowPatch) => void;
  onRemove: () => void;
}

const shown = (amount: number | null) => (amount === null ? '' : formatMoney(amount));

export default function BudgetRowItem({ row, index, people, onEdit, onRemove }: Props) {
  const [text, setText] = useState(shown(row.amount));
  const [wrong, setWrong] = useState(false);
  const label = row.name.trim() || `khoản ${index + 1}`;
  const def = SUGGESTIONS.find((s) => s.id === row.goiY);
  const hint = def && resolveSuggestion(def, people);

  /** Giá tự động đang là số của một cách tính: đổi cách tính thì quy đổi để tổng cả nhóm không đổi. */
  const switchPer = (per: BudgetRow['per']) => {
    if (!row.auto) return onEdit({ per });
    const now = rowAmount(row, people);
    const amount = now === null ? null : per === 'moi' ? Math.ceil(now / people / 1000) * 1000 : now * people;
    setText(shown(amount));
    onEdit({ per, amount });
  };

  return (
    <li className="cbi-khoan">
      <input
        type="text"
        className="cbi-khoan__ten"
        aria-label={`Tên khoản ${index + 1}`}
        placeholder="Tên khoản"
        value={row.name}
        maxLength={MAX_NAME}
        onChange={(e) => onEdit({ name: e.target.value })}
      />
      <select aria-label={`Cách tính: ${label}`} value={row.per} onChange={(e) => switchPer(e.target.value as BudgetRow['per'])}>
        <option value="chia">cả nhóm</option>
        <option value="moi">mỗi người</option>
      </select>
      <input
        type="text"
        className="cbi-khoan__tien"
        aria-label={`Số tiền: ${label}`}
        aria-invalid={wrong}
        placeholder="Nhập số tiền"
        value={row.auto ? shown(rowAmount(row, people)) : text}
        maxLength={20}
        onChange={(e) => {
          setText(e.target.value);
          setWrong(false);
          onEdit({ amount: parseMoney(e.target.value) ?? null });
        }}
        onBlur={() => {
          if (row.auto) return; // chưa gõ gì: số đang theo số người
          const value = parseMoney(text);
          if (value === undefined) setWrong(true);
          else setText(shown(value));
        }}
      />
      <button type="button" className="cbi-xoa" aria-label={`Xoá khoản ${row.name.trim() || index + 1}`} onClick={onRemove}>
        <Icon name="dong" size={20} />
      </button>
      {wrong && <p className="cbi-sai">Chưa hiểu số này. Gõ như 600.000 hoặc 600k.</p>}
      {hint && (
        <p className="cbi-phu cbi-khoan__goi-y">
          {hint.hint}{' '}
          {hint.url && (
            <a className="cbi-nguon" href={hint.url} target="_blank" rel="noreferrer">
              {hint.source}
            </a>
          )}
        </p>
      )}
    </li>
  );
}
