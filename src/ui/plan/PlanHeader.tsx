import { useEffect, useRef, useState } from 'react';
import type { DayLength, Plan } from '../../lib/itinerary';
import { shareLink } from '../../lib/planLink';
import Icon from '../Icon';
import { daysText, planSize } from './board';

const LENGTHS: DayLength[] = [2, 2.5, 3];

export interface PlanHeaderProps {
  plan: Plan;
  desktop: boolean;
  expanded: boolean;
  onExpand: () => void;
  onDays: (days: DayLength) => void;
  undoLabel: string | null;
  onUndo: () => void;
  onPickDate: () => void;
  shareBase: () => string;
}

/** Tên màn, độ dài chuyến, chia sẻ, mở rộng. */
export default function PlanHeader({ plan, desktop, expanded, onExpand, onDays, undoLabel, onUndo, onPickDate, shareBase }: PlanHeaderProps) {
  const [status, setStatus] = useState('');
  const [url, setUrl] = useState('');
  const title = useRef<HTMLHeadingElement>(null);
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

  return (
    <>
      <div className="plan__dau">
        <h2 ref={title} tabIndex={-1}>
          Lịch trình
        </h2>
        {desktop ? (
          <div className="doan" role="group" aria-label="Độ dài chuyến đi">
            {LENGTHS.map((n) => (
              <button key={n} type="button" aria-pressed={plan.days === n} onClick={() => onDays(n)}>
                {daysText(n)}
              </button>
            ))}
          </div>
        ) : (
          <select
            className="plan__ngay-chon"
            aria-label="Độ dài chuyến đi"
            value={plan.days}
            onChange={(e) => onDays(Number(e.target.value) as DayLength)}
          >
            {LENGTHS.map((n) => (
              <option key={n} value={n}>
                {daysText(n)}
              </option>
            ))}
          </select>
        )}
        <span className="plan__cach" />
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
        <button type="button" className="nut-chu" onClick={share} disabled={planSize(plan) === 0}>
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
      <div className="plan__phu">
        {!plan.startDate && (
          <a
            className="plan__chon-ngay"
            href="#/chuan-bi"
            onClick={(e) => {
              if (e.ctrlKey || e.metaKey || e.shiftKey) return;
              e.preventDefault();
              onPickDate();
            }}
          >
            Chọn ngày đi
          </a>
        )}
        {planSize(plan) > 0 && (
          <button type="button" className="nut-chu plan__in" onClick={() => window.print()}>
            In lịch trình
          </button>
        )}
      </div>
      <div className="plan__bao" role="status">
        {status && <p>{status}</p>}
      </div>
      {url && (
        <input className="plan__link" readOnly value={url} aria-label="Link chia sẻ" onFocus={(e) => e.currentTarget.select()} />
      )}
    </>
  );
}
