import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { DayLength, Plan } from '../../lib/itinerary';
import { shareLink } from '../../lib/planLink';
import { parseDate, shortDate, tripRange } from '../../lib/tripDate';
import BuildButton from '../build/BuildButton';
import Icon from '../Icon';
import { daysText, planSize } from './board';

const LENGTHS: DayLength[] = [2, 2.5, 3];

export interface PlanHeaderProps {
  plan: Plan;
  desktop: boolean;
  expanded: boolean;
  onExpand: () => void;
  onDays: (days: DayLength) => void;
  onBuild?: () => void;
  /** Đổi ngày đi. Trả về false nếu lịch không được đổi. */
  onDate: (plan: Plan, label: string) => boolean;
  undoLabel: string | null;
  onUndo: () => void;
  shareBase: () => string;
  /** Bảng có ô "Ngày đi" đang mở hay đóng. */
  onDatePanel?: (open: boolean) => void;
}

/** Tên màn, ngày đi và độ dài chuyến, hoàn tác, chia sẻ, mở rộng. */
export default function PlanHeader({ plan, desktop, expanded, onExpand, onDays, onBuild, onDate, undoLabel, onUndo, shareBase, onDatePanel }: PlanHeaderProps) {
  const [status, setStatus] = useState('');
  const [url, setUrl] = useState('');
  const [panel, setPanel] = useState<'ngay' | 'gui' | null>(null);
  // Ô giữ chữ riêng: lúc đang gõ dở năm thì chưa ghi vào lịch.
  const [date, setDate] = useState(plan.startDate ?? '');
  useEffect(() => onDatePanel?.(panel === 'ngay'), [panel]);
  useEffect(() => setDate(plan.startDate ?? ''), [plan.startDate]);
  const title = useRef<HTMLHeadingElement>(null);
  const dayButton = useRef<HTMLButtonElement>(null);
  const shareButton = useRef<HTMLButtonElement>(null);
  const undid = useRef(false);
  // Link và câu báo là của lịch cũ: lịch đổi thì bỏ.
  useEffect(() => {
    setStatus('');
    setUrl('');
  }, [plan]);
  // Hoàn tác bước cuối thì nút bị tắt: đưa focus về tên màn.
  useEffect(() => {
    if (undid.current && undoLabel === null) title.current?.focus({ preventScroll: true });
    undid.current = false;
  }, [undoLabel]);

  const share = async () => {
    setPanel(null);
    shareButton.current?.focus();
    const link = shareLink(shareBase(), plan);
    setUrl('');
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Lịch trình Đắk Lắk', text: 'Lịch trình chuyến Đắk Lắk của mình', url: link });
        setStatus('Đã mở chia sẻ.');
        return;
      } catch (e) {
        if ((e as { name?: string })?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      setStatus('Đã sao chép link lịch trình.');
    } catch {
      setUrl(link);
      setStatus('Không tự sao chép được. Hãy chép link bên dưới.');
    }
  };

  const pickDate = (value: string) => {
    setDate(value);
    const picked = parseDate(value);
    let taken = true;
    if (picked && value !== plan.startDate) taken = onDate({ ...plan, startDate: value }, `Đã chọn ngày đi ${shortDate(picked)}.`);
    if (!value && plan.startDate) {
      const next = { ...plan };
      delete next.startDate;
      taken = onDate(next, 'Đã bỏ ngày đi.');
    }
    if (!taken) setDate(plan.startDate ?? '');
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !panel) return;
    (panel === 'ngay' ? dayButton : shareButton).current?.focus();
    setPanel(null);
  };
  const toggle = (which: 'ngay' | 'gui') => setPanel((p) => (p === which ? null : which));
  const range = tripRange(plan);
  const trip = range ? (desktop ? `${range}, ${daysText(plan.days)}` : range) : daysText(plan.days);

  return (
    <div onKeyDown={onKeyDown}>
      <div className="plan__dau">
        <h2 ref={title} tabIndex={-1}>
          Lịch trình
        </h2>
        <button type="button" ref={dayButton} className="nut-chu plan__ngay-nut" aria-expanded={panel === 'ngay'} aria-label={`Ngày đi và số ngày: ${trip}`} onClick={() => toggle('ngay')}>
          {trip}
          <Icon name="xuong" size={16} />
        </button>
        <span className="plan__cach" />
        {desktop && onBuild && <BuildButton className="nut-nho xl-vao--dau" onClick={onBuild} />}
        {/* Còn đó khi câu báo đã tắt: điện thoại không có Ctrl+Z. */}
        <button
          type="button"
          className="nut-chu"
          aria-label={`Hoàn tác: ${undoLabel ?? 'chưa có gì để hoàn tác'}`}
          title={undoLabel ? `Hoàn tác: ${undoLabel}` : undefined}
          disabled={undoLabel === null}
          onClick={() => {
            undid.current = true;
            onUndo();
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3" />
          </svg>
          {desktop && <span>Hoàn tác</span>}
        </button>
        <button type="button" ref={shareButton} className="nut-chu" aria-expanded={panel === 'gui'} onClick={() => toggle('gui')} disabled={planSize(plan) === 0}>
          <Icon name="chia-se" size={20} />
          <span className={desktop ? undefined : 'sr-only'}>Chia sẻ</span>
        </button>
        {desktop && (
          <button type="button" className="nut-chu plan__rong-nut" onClick={onExpand}>
            {expanded && <Icon name="thu-gon" size={20} />}
            {expanded ? 'Thu gọn' : 'Mở rộng'}
          </button>
        )}
      </div>
      {panel === 'ngay' && (
        <div className="plan__bang">
          <label className="plan__bang-o">
            Ngày đi
            <input type="date" value={date} onChange={(e) => pickDate(e.target.value)} />
          </label>
          <div className="doan" role="group" aria-label="Độ dài chuyến đi">
            {LENGTHS.map((n) => (
              <button key={n} type="button" aria-pressed={plan.days === n} onClick={() => onDays(n)}>
                {daysText(n)}
              </button>
            ))}
          </div>
        </div>
      )}
      {panel === 'gui' && (
        <div className="plan__bang">
          <button type="button" className="nut-nho" onClick={share}>
            <Icon name="chia-se" size={20} />
            Gửi link
          </button>
          <button
            type="button"
            className="nut-nho"
            onClick={() => {
              setPanel(null);
              shareButton.current?.focus();
              window.print();
            }}
          >
            <Icon name="in" size={20} />
            In lịch trình
          </button>
        </div>
      )}
      <div className="plan__bao" role="status">
        {status && <p>{status}</p>}
      </div>
      {url && (
        <input className="plan__link" readOnly value={url} aria-label="Link chia sẻ" onFocus={(e) => e.currentTarget.select()} />
      )}
    </div>
  );
}
