import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import type { Place } from '../data/types';
import { DEFAULT_PLANS } from '../lib/defaultPlans';
import { driveMinutes } from '../lib/driveTime';
import { fmtMinutes } from '../lib/format';
import {
  activeSlotKeys,
  movePlace,
  removeFromPlan,
  setDays,
  slotLoad,
  type DayLength,
  type Plan,
  type SlotKey,
} from '../lib/itinerary';
import { dayRouteUrl } from '../lib/mapsLink';
import { encodePlan } from '../lib/shareCodec';

const DAY_OPTIONS: { value: DayLength; label: string }[] = [
  { value: 2, label: '2 ngày' },
  { value: 2.5, label: '2,5 ngày' },
  { value: 3, label: '3 ngày' },
];
const SLOT_LABEL = { sang: 'Sáng', chieu: 'Chiều', toi: 'Tối' } as const;
const SLOT_TIME = { sang: '7:30–11:30', chieu: '13:30–17:30', toi: '18:00–21:30' } as const;

type Target = { slot: SlotKey | 'unscheduled'; index: number };
const slotName = (k: SlotKey): string => {
  const [d, s] = k.split('-');
  return `${SLOT_LABEL[s as keyof typeof SLOT_LABEL]} ngày ${d}`;
};

export interface ItineraryPanelProps {
  plan: Plan;
  places: Place[];
  onChange: (plan: Plan) => void;
  drive?: (a: string, b: string) => number;
  suggested?: Record<DayLength, Plan>;
  onSelectPlace?: (id: string) => void;
  onClose?: () => void;
  shareBase?: () => string;
}

export function planSize(plan: Plan): number {
  return Object.values(plan.slots).reduce((n, l) => n + (l?.length ?? 0), 0) + plan.unscheduled.length;
}

export default function ItineraryPanel({
  plan,
  places,
  onChange,
  drive = driveMinutes,
  suggested = DEFAULT_PLANS,
  onSelectPlace,
  onClose,
  shareBase = () => `${window.location.origin}${window.location.pathname}`,
}: ItineraryPanelProps) {
  const byId = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);
  const keys = useMemo(() => activeSlotKeys(plan.days), [plan.days]);
  const total = planSize(plan);
  const [confirming, setConfirming] = useState(false);
  const [status, setStatus] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; target: Target | null } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const planRef = useRef(plan);
  planRef.current = plan;

  const applySuggested = () => {
    const base = suggested[plan.days];
    const known = new Set(byId.keys());
    const slots: Plan['slots'] = {};
    for (const [k, l] of Object.entries(base.slots) as [SlotKey, string[]][]) slots[k] = l.filter((id) => known.has(id));
    onChange({ ...base, slots, unscheduled: base.unscheduled.filter((id) => known.has(id)) });
    setConfirming(false);
  };
  const onSuggestClick = () => (total === 0 ? applySuggested() : setConfirming(true));

  const share = async () => {
    const url = `${shareBase()}#p=${encodePlan(plan)}`;
    setShareUrl('');
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Lịch trình Đắk Lắk', text: 'Lịch trình chuyến Đắk Lắk của mình', url });
        setStatus('Đã mở chia sẻ.');
        return;
      } catch (e) {
        if ((e as { name?: string })?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setStatus('Đã sao chép link lịch trình.');
    } catch {
      setShareUrl(url);
      setStatus('Không tự sao chép được. Hãy chép link bên dưới.');
    }
  };

  // Kéo thả bằng Pointer Events: hoạt động cả chuột lẫn cảm ứng.
  const dragId = drag?.id ?? null;
  const findTarget = useCallback((x: number, y: number, id: string): Target | null => {
    const els = typeof document.elementsFromPoint === 'function' ? document.elementsFromPoint(x, y) : [];
    const zone = els.map((e) => (e as HTMLElement).closest?.('[data-drop]')).find(Boolean) as HTMLElement | null | undefined;
    if (!zone) return null;
    const cards = Array.from(zone.querySelectorAll<HTMLElement>('[data-card-id]')).filter((c) => c.dataset.cardId !== id);
    let index = 0;
    for (const c of cards) {
      const r = c.getBoundingClientRect();
      if (y > r.top + r.height / 2) index += 1;
    }
    return { slot: zone.dataset.drop as Target['slot'], index };
  }, []);

  useEffect(() => {
    if (!dragId) return;
    const move = (e: PointerEvent) => {
      const sc = scrollRef.current;
      if (sc) {
        const r = sc.getBoundingClientRect();
        if (e.clientY < r.top + 56) sc.scrollTop -= 14;
        else if (e.clientY > r.bottom - 56) sc.scrollTop += 14;
      }
      setDrag({ id: dragId, x: e.clientX, y: e.clientY, target: findTarget(e.clientX, e.clientY, dragId) });
    };
    const up = (e: PointerEvent) => {
      const t = findTarget(e.clientX, e.clientY, dragId);
      if (t) onChange(movePlace(planRef.current, dragId, t.slot, t.index));
      setDrag(null);
    };
    const cancel = () => setDrag(null);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
    };
  }, [dragId, findTarget, onChange]);

  const startDrag = (e: RPointerEvent, id: string) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    setOpenMenu(null);
    setDrag({ id, x: e.clientX, y: e.clientY, target: null });
  };

  const locate = (id: string): { slot: SlotKey | 'unscheduled'; index: number } => {
    for (const k of keys) {
      const i = (plan.slots[k] ?? []).indexOf(id);
      if (i >= 0) return { slot: k, index: i };
    }
    return { slot: 'unscheduled', index: plan.unscheduled.indexOf(id) };
  };

  const renderCard = (id: string, slot: SlotKey | 'unscheduled', index: number, listLen: number) => {
    const p = byId.get(id);
    if (!p) return null;
    const menuOpen = openMenu === id;
    return (
      <li key={id} data-card-id={id} className={`icard${dragId === id ? ' icard--dragging' : ''}`}>
        <div className="icard__row">
          <button
            type="button"
            className="icard__grip"
            aria-label={`Kéo ${p.name} để đổi chỗ`}
            onPointerDown={(e) => startDrag(e, id)}
          >
            <span aria-hidden="true">⠿</span>
          </button>
          <button type="button" className="icard__name" onClick={() => onSelectPlace?.(id)}>
            {p.name}
          </button>
          <button
            type="button"
            className="icard__more"
            aria-expanded={menuOpen}
            aria-label={`Sắp xếp ${p.name}`}
            onClick={() => setOpenMenu(menuOpen ? null : id)}
          >
            Sửa
          </button>
        </div>
        {menuOpen && (
          <div className="icard__menu">
            <button
              type="button"
              className="mini"
              disabled={index === 0}
              aria-label={`Chuyển ${p.name} lên`}
              onClick={() => onChange(movePlace(plan, id, slot, index - 1))}
            >
              ↑ Lên
            </button>
            <button
              type="button"
              className="mini"
              disabled={index >= listLen - 1}
              aria-label={`Chuyển ${p.name} xuống`}
              onClick={() => onChange(movePlace(plan, id, slot, index + 1))}
            >
              ↓ Xuống
            </button>
            <label className="mini mini--select">
              <span className="sr-only">Chuyển {p.name} tới</span>
              <select
                value={slot}
                aria-label={`Chuyển ${p.name} tới buổi`}
                onChange={(e) => onChange(movePlace(plan, id, e.target.value as SlotKey | 'unscheduled', 999))}
              >
                {keys.map((k) => (
                  <option key={k} value={k}>
                    {slotName(k)}
                  </option>
                ))}
                <option value="unscheduled">Chưa xếp</option>
              </select>
            </label>
            <button type="button" className="mini mini--danger" onClick={() => onChange(removeFromPlan(plan, id))}>
              Bỏ khỏi lịch
            </button>
          </div>
        )}
      </li>
    );
  };

  const dropClass = (slot: string) => (drag?.target?.slot === slot ? ' drop--over' : '');

  const days = [1, 2, 3].filter((d) => keys.some((k) => k.startsWith(`${d}-`)));

  return (
    <section className="panel" aria-label="Lịch trình">
      <div className="panel__head">
        <h2>Lịch trình</h2>
        {onClose && (
          <button type="button" className="panel__close" onClick={onClose} aria-label="Thu gọn lịch trình">
            ▾
          </button>
        )}
      </div>
      <div className="seg" role="radiogroup" aria-label="Độ dài chuyến đi">
        {DAY_OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={plan.days === o.value}
            className={`seg__opt${plan.days === o.value ? ' seg__opt--on' : ''}`}
            onClick={() => onChange(setDays(plan, o.value))}
          >
            {o.label}
          </button>
        ))}
      </div>

      <div className="panel__scroll" ref={scrollRef}>
        {total === 0 && (
          <div className="empty">
            <p className="empty__title">Lịch trống. Bạn muốn bắt đầu từ đâu?</p>
            <p>Dùng lịch gợi ý rồi sửa tiếp, hoặc bấm một điểm trên bản đồ và chọn “Thêm vào lịch”.</p>
          </div>
        )}

        <div className="panel__actions">
          <button type="button" className={`btn ${total === 0 ? 'btn--primary' : 'btn--ghost'}`} onClick={onSuggestClick}>
            Dùng lịch gợi ý
          </button>
          <button type="button" className="btn btn--ghost" onClick={share} disabled={total === 0}>
            Chia sẻ
          </button>
        </div>
        {confirming && (
          <div className="confirm" role="alertdialog" aria-label="Xác nhận thay lịch">
            <p>Lịch hiện tại sẽ bị thay bằng lịch gợi ý {DAY_OPTIONS.find((o) => o.value === plan.days)?.label}. Thay không?</p>
            <div>
              <button type="button" className="btn btn--primary" onClick={applySuggested}>
                Thay bằng lịch gợi ý
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => setConfirming(false)}>
                Giữ lịch của mình
              </button>
            </div>
          </div>
        )}
        {status && (
          <p className="status" role="status">
            {status}
          </p>
        )}
        {shareUrl && <input className="shareurl" readOnly value={shareUrl} aria-label="Link chia sẻ" onFocus={(e) => e.currentTarget.select()} />}

        {days.map((d) => {
          const dayKeys = keys.filter((k) => k.startsWith(`${d}-`));
          const stops = dayKeys.flatMap((k) => plan.slots[k] ?? []).map((id) => byId.get(id)).filter((p): p is Place => !!p);
          const route = stops.length ? dayRouteUrl(stops) : null;
          return (
            <section key={d} className="day">
              <h3 className="day__title">
                Ngày {d}
                {dayKeys.length === 1 && <small> (nửa ngày)</small>}
              </h3>
              {dayKeys.map((k) => {
                const ids = plan.slots[k] ?? [];
                const load = slotLoad(plan, k, places, drive);
                const pct = Math.min(100, Math.round((load.usedMin / load.capacityMin) * 100));
                const slot = k.split('-')[1] as keyof typeof SLOT_LABEL;
                return (
                  <div key={k} className="slot">
                    <div className="slot__head">
                      <span className="slot__name">{SLOT_LABEL[slot]}</span>
                      <span className="slot__time">{SLOT_TIME[slot]}</span>
                      <span className={`slot__used${load.overloaded ? ' slot__used--over' : ''}`}>
                        {fmtMinutes(load.usedMin)} / {fmtMinutes(load.capacityMin)}
                      </span>
                    </div>
                    <div
                      className={`loadbar${load.overloaded ? ' loadbar--over' : ''}`}
                      role="meter"
                      aria-label={`Mức đầy ${SLOT_LABEL[slot]} ngày ${d}`}
                      aria-valuemin={0}
                      aria-valuemax={load.capacityMin}
                      aria-valuenow={load.usedMin}
                    >
                      <i style={{ width: `${pct}%` }} />
                    </div>
                    {load.overloaded && (
                      <p className="slot__warn" role="alert">
                        Buổi này hơi dày
                      </p>
                    )}
                    <ul data-drop={k} className={`drop${dropClass(k)}${ids.length === 0 ? ' drop--empty' : ''}`}>
                      {ids.length === 0 && <li className="drop__hint">Trống. Kéo một điểm vào đây hoặc thêm từ bản đồ.</li>}
                      {ids.map((id, i) => {
                        // Mục riêng không có chặng lái xe nên tìm chặng theo điểm đến.
                        const leg = load.legs.find((l) => l.to === id);
                        return (
                          <FragmentItem key={id}>
                            {leg && leg.minutes > 0 && (
                              <li className="leg" aria-label={`Lái xe ${leg.minutes} phút`}>
                                <span>🚗 {leg.minutes}' {leg === load.legs[0] ? `từ ${leg.from === 'bmt' ? 'BMT' : byId.get(leg.from)?.name ?? ''}` : ''}</span>
                              </li>
                            )}
                            {renderCard(id, k, i, ids.length)}
                          </FragmentItem>
                        );
                      })}
                      {(() => {
                        const last = load.legs[load.legs.length - 1];
                        return last && last.to === 'bmt' && last.minutes > 0 ? (
                          <li className="leg" aria-label={`Lái xe về BMT ${last.minutes} phút`}>
                            <span>🚗 {last.minutes}' về BMT</span>
                          </li>
                        ) : null;
                      })()}
                    </ul>
                  </div>
                );
              })}
              {route && (
                <div className="route">
                  <a className="btn btn--ghost" href={route.url} target="_blank" rel="noreferrer noopener">
                    Mở lộ trình ngày {d} trong Google Maps
                  </a>
                  {route.omitted > 0 && (
                    <p className="route__note">
                      Google Maps chỉ nhận tối đa 9 điểm dừng, nên {route.omitted} điểm cuối của ngày {d} chưa có trong link.
                    </p>
                  )}
                </div>
              )}
            </section>
          );
        })}

        <section className="day day--unscheduled">
          <h3 className="day__title">Chưa xếp</h3>
          <ul data-drop="unscheduled" className={`drop${dropClass('unscheduled')}${plan.unscheduled.length === 0 ? ' drop--empty' : ''}`}>
            {plan.unscheduled.length === 0 && <li className="drop__hint">Điểm bị đẩy ra khi rút ngắn chuyến sẽ nằm ở đây, không bị mất.</li>}
            {plan.unscheduled.map((id, i) => renderCard(id, 'unscheduled', i, plan.unscheduled.length))}
          </ul>
        </section>
      </div>

      {drag && (
        <div className="ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          {byId.get(drag.id)?.name} · {locate(drag.id).slot === 'unscheduled' ? 'Chưa xếp' : slotName(locate(drag.id).slot as SlotKey)}
        </div>
      )}
    </section>
  );
}

function FragmentItem({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
