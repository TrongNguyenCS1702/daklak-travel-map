import { useState } from 'react';
import { formatMoney, suggestionsFor, totals, type BudgetRow } from '../../lib/budget';
import type { Plan } from '../../lib/itinerary';
import Icon from '../Icon';
import BudgetRowItem, { type RowPatch } from './BudgetRowItem';

interface Props {
  plan: Plan;
  people: number;
  rows: BudgetRow[];
  onAdd: (row: Omit<BudgetRow, 'id'>) => void;
  onEdit: (id: string, patch: RowPatch) => void;
  onRemove: (id: string) => void;
}

export default function Budget({ plan, people, rows, onAdd, onEdit, onRemove }: Props) {
  // Chưa có khoản nào thì mở sẵn gợi ý.
  const [open] = useState(rows.length === 0);
  const sum = totals(rows, people);
  const offers = suggestionsFor(plan, people).filter((s) => !rows.some((r) => r.goiY === s.id));

  return (
    <section aria-labelledby="cbi-chi-phi">
      <div className="cbi-tieu">
        <h3 id="cbi-chi-phi">Chi phí</h3>
      </div>
      {rows.length === 0 && <p className="cbi-phu">Chưa có khoản nào. Tự thêm hoặc chọn từ giá tham khảo bên dưới.</p>}
      <ul className="cbi-ds">
        {rows.map((row, i) => (
          <BudgetRowItem key={row.id} row={row} index={i} people={people} onEdit={(patch) => onEdit(row.id, patch)} onRemove={() => onRemove(row.id)} />
        ))}
      </ul>
      <button type="button" className="cbi-nut" onClick={() => onAdd({ name: '', amount: null, per: 'chia' })}>
        <Icon name="cong" size={18} />
        Thêm khoản
      </button>

      <dl className="cbi-tong">
        <div>
          <dt>Tổng</dt>
          <dd data-testid="tong">{formatMoney(sum.total)}</dd>
        </div>
        <div>
          <dt>Mỗi người ({people} người)</dt>
          <dd data-testid="moi-nguoi">
            {sum.rounded && 'khoảng '}
            {formatMoney(sum.perPerson)}
          </dd>
        </div>
      </dl>
      {sum.filled < sum.count && (
        <p className="cbi-phu">
          Mới có {sum.filled} trong {sum.count} khoản. Điền thêm để ra tổng gần đúng.
        </p>
      )}

      {offers.length > 0 && (
        <details className="cbi-goi-y" open={open}>
          <summary>Giá tham khảo ({offers.length})</summary>
          <ul className="cbi-ds">
            {offers.map((s) => (
              <li key={s.id}>
                <div>
                  <strong>{s.name}</strong>
                  <p className="cbi-phu">{s.hint}</p>
                  {s.url && (
                    <a className="cbi-nguon" href={s.url} target="_blank" rel="noreferrer">
                      {s.source}
                    </a>
                  )}
                </div>
                <button type="button" className="cbi-nut" aria-label={`Thêm ${s.name}`} onClick={() => onAdd({ name: s.name, amount: s.amount, per: s.per, goiY: s.id, ...(s.auto && { auto: s.auto }) })}>
                  Thêm
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
