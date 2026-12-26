import { useRef, useState } from 'react';
import {
  defOf,
  formatMoney,
  formatTotal,
  notIncluded,
  planCosts,
  resolveSuggestion,
  RIDES,
  shortList,
  suggestionsFor,
  ticketWarning,
  totals,
  type BudgetRow,
  type Ride,
  type Suggestion,
} from '../../lib/budget';
import type { Plan } from '../../lib/itinerary';
import Icon from '../Icon';
import BudgetRowItem, { type RowPatch } from './BudgetRowItem';
import Fold from './Fold';
import { focusNear } from './focus';

interface Props {
  open: boolean;
  onFold: () => void;
  plan: Plan;
  people: number;
  rows: BudgetRow[];
  /** Trả lời "Đi bằng gì?" đã lưu. */
  ride?: Ride;
  /** Khoản theo lịch đã xoá. */
  gone?: string[];
  onRide: (ride: Ride, row?: Omit<BudgetRow, 'id'>) => void;
  onAdd: (row: Omit<BudgetRow, 'id'>) => void;
  onEdit: (id: string, patch: RowPatch, fromPlan?: BudgetRow) => void;
  onRemove: (id: string, fromPlan?: BudgetRow) => void;
  onOpenGuide: (sectionId: string) => void;
}

const toRow = (s: Suggestion): Omit<BudgetRow, 'id'> => ({
  name: s.name,
  amount: s.amount,
  per: s.per,
  goiY: s.id,
  ...(s.auto && { auto: s.auto }),
  ...(s.donVi && { donVi: s.donVi }),
});

export default function Budget({ open: unfolded, onFold, plan, people, rows, ride, gone = [], onRide, onAdd, onEdit, onRemove, onOpenGuide }: Props) {
  const addButton = useRef<HTMLButtonElement>(null);
  const fromPlan = planCosts(plan, people);
  // Theo thứ tự trong lịch: khoản đã lưu (đã sửa hay tự thêm) đứng thay khoản tự điền cùng loại.
  const linked = fromPlan.rows.flatMap((auto) => {
    const saved = rows.filter((r) => r.goiY === auto.goiY);
    return saved.length ? saved : gone.includes(auto.goiY!) ? [] : [auto];
  });
  const shown = [...new Set(linked), ...rows.filter((r) => !linked.includes(r))];
  const unsaved = (id: string) => (rows.some((r) => r.id === id) ? undefined : shown.find((r) => r.id === id));
  // Chưa có khoản nào thì mở sẵn gợi ý.
  const [open] = useState(shown.length === 0);
  const sum = totals(shown, people, plan.days);
  const missing = [...sum.missing, ...fromPlan.missing];
  const offers = suggestionsFor(plan, people).filter((s) => !shown.some((r) => r.goiY === s.id));
  const perPerson = `${!sum.ranged && sum.rounded ? 'khoảng ' : ''}${sum.ranged ? formatTotal(sum.perLow, sum.perHigh) : formatMoney(sum.perLow)}`;
  const left = notIncluded(shown, people, plan.days, fromPlan.missing);
  const summary = unfolded
    ? 'Giá để tham khảo, có nguồn'
    : shown.length
      ? `${perPerson} mỗi người${left ? `. ${left}` : ''}`
      : 'Chưa có khoản nào';
  const pickRide = (id: Ride) => {
    const goiY = RIDES.find((r) => r.id === id)!.goiY;
    const def = defOf(goiY);
    onRide(id, def && toRow(resolveSuggestion(def, people)));
  };

  return (
    <Fold id="phi" title="Chi phí" summary={summary} open={unfolded} onToggle={onFold}>
      <div className="cbi-xe" role="group" aria-label="Đi bằng gì?">
        <b>Đi bằng gì?</b>
        {RIDES.map((r) => (
          <button key={r.id} type="button" className="cbi-nut" aria-pressed={ride === r.id} onClick={() => pickRide(r.id)}>
            {r.label}
          </button>
        ))}
      </div>
      {ride === 'xe-may' && people > 2 && <p className="cbi-phu">Một xe chở 2 người: đông hơn thì thêm khoản cho xe nữa.</p>}
      {ride === 'rieng' && (
        <p className="cbi-phu">
          Chỉ còn tiền xăng, tự thêm một khoản nếu muốn.{' '}
          <button type="button" className="cbi-lien" onClick={() => onOpenGuide('di-lai')}>
            Xem giá xăng
          </button>
        </p>
      )}
      {shown.length === 0 && <p className="cbi-phu">Chưa có khoản nào. Tự thêm hoặc chọn từ giá tham khảo bên dưới.</p>}
      <ul className="cbi-ds">
        {shown.map((row, i) => (
          <BudgetRowItem
            key={row.id}
            row={row}
            index={i}
            people={people}
            days={plan.days}
            warning={ticketWarning(row.goiY, fromPlan.rows)}
            onEdit={(patch) => onEdit(row.id, patch, unsaved(row.id))}
            onRemove={(button) => {
              focusNear(button, '.cbi-xoa', addButton.current);
              onRemove(row.id, unsaved(row.id));
            }}
          />
        ))}
      </ul>
      <div className="cbi-nut-hang">
        <button type="button" className="cbi-nut" data-them-khoan ref={addButton} onClick={() => onAdd({ name: '', amount: null, per: 'chia' })}>
          <Icon name="cong" size={18} />
          Thêm khoản
        </button>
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
          <dd data-testid="moi-nguoi">{perPerson}</dd>
        </div>
      </dl>
      {left && <p className="cbi-chua">{left}.</p>}
      {shown.some((r) => RIDES.some((ride) => ride.goiY && ride.goiY === r.goiY)) && <p className="cbi-phu">Chưa tính xăng.</p>}
      {missing.length > 0 && <p className="cbi-phu">Chưa có giá: {shortList(missing, sum.missing.length ? 'khoản' : 'nơi')}</p>}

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
    </Fold>
  );
}
