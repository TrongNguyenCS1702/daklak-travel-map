import { useEffect, useId, useRef, useState } from 'react';
import { defOf, formatMoney, formatRange, MAX_TIMES, parseMoney, priceRow, resolveSuggestion, rowAmount, type BudgetRow } from '../../lib/budget';
import type { DayLength } from '../../lib/itinerary';
import { MAX_NAME } from '../../lib/prep';
import Icon from '../Icon';

export type RowPatch = Partial<Pick<BudgetRow, 'name' | 'amount' | 'per' | 'times' | 'donVi'>>;

interface Props {
  row: BudgetRow;
  index: number;
  people: number;
  days: DayLength;
  /** Câu nhắc riêng của khoản này, tuỳ lịch. */
  warning?: string;
  onEdit: (patch: RowPatch) => void;
  onRemove: (button: HTMLButtonElement) => void;
}

const shown = (amount: number | null) => (amount === null ? '' : formatMoney(amount));

export default function BudgetRowItem({ row, index, people, days, warning, onEdit, onRemove }: Props) {
  const [text, setText] = useState(shown(row.amount));
  const [wrong, setWrong] = useState(false);
  const money = useRef<HTMLInputElement>(null);
  // Số đổi từ nơi khác (tab khác): hiện số mới, trừ khi đang gõ trong ô.
  useEffect(() => {
    if (document.activeElement === money.current) return;
    setText(shown(row.amount));
    setWrong(false);
  }, [row.amount]);
  const label = row.name.trim() || `khoản ${index + 1}`;
  const def = defOf(row.goiY);
  const hint = def && resolveSuggestion(def, people);
  const errorId = useId();
  const { unit, times, heads, price, total } = priceRow(row, people, days);
  const ranged = price !== null && price[0] !== price[1];
  const multiplied = times * heads !== 1;

  /** Giá tự động đang là số của một cách tính: đổi cách tính thì quy đổi để tổng cả nhóm không đổi. */
  const switchPer = (per: BudgetRow['per']) => {
    if (!row.auto) return onEdit({ per });
    const now = rowAmount(row, people);
    const amount = now === null ? null : per === 'moi' ? Math.ceil(now / people / 1000) * 1000 : now * people;
    setText(shown(amount));
    onEdit({ per, amount });
  };

  return (
    <li className="cbi-khoan" data-id={row.id}>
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
        ref={money}
        type="text"
        className="cbi-khoan__tien"
        aria-label={`Số tiền: ${label}`}
        aria-invalid={wrong}
        aria-describedby={wrong ? errorId : undefined}
        name={`so-tien-${row.id}`}
        autoComplete="off"
        placeholder={unit ? `Giá 1 ${unit}` : 'Nhập số tiền'}
        value={row.auto ? shown(rowAmount(row, people)) : text}
        maxLength={20}
        // Vào ô đang trống thì số sắp gõ là giá một ngày, một đêm; chốt một lần, không đổi giữa lúc gõ.
        onFocus={() => {
          if (unit && !row.donVi && row.amount === null && !text) onEdit({ donVi: true });
        }}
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
      <button type="button" className="cbi-xoa" aria-label={`Xoá khoản ${row.name.trim() || index + 1}`} onClick={(e) => onRemove(e.currentTarget)}>
        <Icon name="dong" size={20} />
      </button>
      {wrong && (
        <p className="cbi-sai" id={errorId} role="alert">
          Chưa hiểu số này. Gõ như 600.000 hoặc 600k.
        </p>
      )}
      {(ranged || unit || row.per === 'moi') && (
        <div className="cbi-khoan__tinh">
          {ranged && (
            <span>
              <strong>{formatRange(price[0], price[1])}</strong>, tham khảo
            </span>
          )}
          {unit && (
            <select aria-label={`Số ${unit}: ${label}`} value={times} onChange={(e) => onEdit({ times: Number(e.target.value) })}>
              {Array.from({ length: MAX_TIMES }, (_, i) => (
                <option key={i} value={i + 1}>
                  × {i + 1} {unit}
                </option>
              ))}
            </select>
          )}
          {row.per === 'moi' && <span>× {people} người</span>}
          {total && multiplied && <span>= {formatRange(total[0], total[1])}</span>}
        </div>
      )}
      {hint && (
        <p className="cbi-phu cbi-khoan__goi-y">
          {ranged ? hint.note : hint.hint}{' '}
          {hint.url && (
            <a className="cbi-nguon" href={hint.url} target="_blank" rel="noreferrer">
              {hint.source}
            </a>
          )}
        </p>
      )}
      {warning && <p className="cbi-phu cbi-khoan__goi-y">{warning}</p>}
    </li>
  );
}
