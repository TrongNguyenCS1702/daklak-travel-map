import { useRef, useState } from 'react';
import { formatMoney, formatTotal, suggestionsFor, totals, type BudgetRow, type Suggestion } from '../../lib/budget';
import type { Plan } from '../../lib/itinerary';
import Icon from '../Icon';
import BudgetRowItem, { type RowPatch } from './BudgetRowItem';
import { focusNear } from './focus';

interface Props {
  plan: Plan;
  people: number;
  rows: BudgetRow[];
  onAdd: (row: Omit<BudgetRow, 'id'>) => void;
  onAddPlan: (rows: Omit<BudgetRow, 'id'>[]) => void;
  onEdit: (id: string, patch: RowPatch) => void;
  onRemove: (id: string) => void;
}

export default function Budget({ plan, people, rows, onAdd, onAddPlan, onEdit, onRemove }: Props) {
  // Chưa có khoản nào thì mở sẵn gợi ý.
  const [open] = useState(rows.length === 0);
  const addButton = useRef<HTMLButtonElement>(null);
  const sum = totals(rows, people, plan.days);
  const offers = suggestionsFor(plan, people).filter((s) => !rows.some((r) => r.goiY === s.id));
  // Giá gắn với điểm đang có trong lịch; giá chung (xe, phòng) thì tự chọn.
  const planOffers = offers.filter((s) => s.placeId);
  const toRow = (s: Suggestion): Omit<BudgetRow, 'id'> => ({
    name: s.name,
    amount: s.amount,
    per: s.per,
    goiY: s.id,
    ...(s.auto && { auto: s.auto }),
    ...(s.donVi && { donVi: s.donVi }),
  });

  return (
    <section aria-labelledby="cbi-chi-phi">
      <div className="cbi-tieu">
        <h3 id="cbi-chi-phi">Chi phí</h3>
      </div>
      {rows.length === 0 && <p className="cbi-phu">Chưa có khoản nào. Tự thêm hoặc chọn từ giá tham khảo bên dưới.</p>}
      <ul className="cbi-ds">
        {rows.map((row, i) => (
          <BudgetRowItem
            key={row.id}
            row={row}
            index={i}
            people={people}
            days={plan.days}
            onEdit={(patch) => onEdit(row.id, patch)}
            onRemove={(button) => {
              focusNear(button, '.cbi-xoa', addButton.current);
              onRemove(row.id);
            }}
          />
        ))}
      </ul>
      <div className="cbi-nut-hang">
        <button type="button" className="cbi-nut" data-them-khoan ref={addButton} onClick={() => onAdd({ name: '', amount: null, per: 'chia' })}>
          <Icon name="cong" size={18} />
          Thêm khoản
        </button>
        {planOffers.length > 0 && (
          <button
            type="button"
            className="cbi-nut"
            data-them-lich
            onClick={() => {
              addButton.current?.focus({ preventScroll: true });
              onAddPlan(planOffers.map(toRow));
            }}
          >
            Thêm các khoản theo lịch
          </button>
        )}
      </div>

      <dl className="cbi-tong">
        <div>
          <dt>Tổng</dt>
          <dd data-testid="tong">
            {formatTotal(sum.low, sum.high)}
            {sum.ranged && ` cho ${people} người`}
          </dd>
        </div>
        <div>
          <dt>Mỗi người ({people} người)</dt>
          <dd data-testid="moi-nguoi">
            {!sum.ranged && sum.rounded && 'khoảng '}
            {sum.ranged ? formatTotal(sum.perLow, sum.perHigh) : formatMoney(sum.perLow)}
          </dd>
        </div>
      </dl>
      {sum.missing.length > 0 && <p className="cbi-phu">Chưa có giá: {sum.missing.join(', ')}</p>}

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
                <button type="button" className="cbi-nut" aria-label={`Thêm ${s.name}`} onClick={(e) => {
                  focusNear(e.currentTarget, '.cbi-nut', addButton.current);
                  onAdd(toRow(s));
                }}>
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
