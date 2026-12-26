/** Lớp "Gộp hai lịch": mỗi chỗ khác nhau một ô tích; mặc định chỉ lấy ghi chú và điểm thêm còn chỗ (`defaultTicks`). */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { PLACES } from '../../data/places';
import { driveMinutes } from '../../lib/driveTime';
import type { Plan } from '../../lib/itinerary';
import { bumped, changeKey, defaultTicks, planDiff } from '../../lib/mergePlans';
import { samePlan } from '../../lib/planLink';
import { useBackLayer } from '../explore/useBackLayer';
import { changeText } from './mergeText';
import '../explore/picker.css';
import './merge.css';

const CTX = { places: PLACES, drive: driveMinutes };

export interface MergePanelProps {
  mine: Plan;
  theirs: Plan;
  /** Gọi ngay trước khi đóng, với khoá (`changeKey`) các dòng đã tích. */
  onMerge: (accept: ReadonlySet<string>) => void;
  onClose: () => void;
}

const FOCUSABLE = 'button:not(:disabled), input';

export default function MergePanel({ mine, theirs, onMerge, onClose }: MergePanelProps) {
  const [changes] = useState(() => planDiff(mine, theirs));
  const [ticked, setTicked] = useState(() => defaultTicks(mine, theirs, CTX));
  const full = useMemo(() => bumped(mine, theirs, ticked, CTX), [mine, theirs, ticked]);
  const close = useBackLayer(onClose);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialog.current?.focus({ preventScroll: true });
    return () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape') return close();
    if (e.key !== 'Tab') return;
    const all = [...dialog.current!.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const edge = e.shiftKey ? all[0] : all.at(-1);
    const onPanel = e.shiftKey && document.activeElement === dialog.current;
    if (document.activeElement !== edge && !onPanel) return;
    e.preventDefault();
    (e.shiftKey ? all.at(-1) : all[0])?.focus();
  };
  const toggle = (id: string) =>
    setTicked((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return createPortal(
    <div className="chon" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="chon__tam" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="gop-ten" onKeyDown={onKeyDown}>
        <div className="chon__dau">
          <h2 id="gop-ten">Gộp hai lịch</h2>
          <button type="button" className="chon__dong" aria-label="Đóng" onClick={close}>
            ✕
          </button>
        </div>
        {changes.length === 0 ? (
          <p className="chon__mo">{samePlan(mine, theirs) ? 'Hai lịch giống nhau, không có gì để gộp.' : 'Không có điểm nào khác để gộp.'}</p>
        ) : (
          <>
            <p className="chon__mo">Tích chỗ nào muốn lấy vào lịch của mình.</p>
            <ul className="gop">
              {changes.map((c, i) => {
                const noRoom = c.kind !== 'ghi' && full.has(c.id);
                return (
                  <li key={changeKey(c)}>
                    <label>
                      <input
                        type="checkbox"
                        checked={ticked.has(changeKey(c))}
                        aria-describedby={noRoom ? `gop-day-${i}` : undefined}
                        onChange={() => toggle(changeKey(c))}
                      />
                      {changeText(c, mine.days)}
                    </label>
                    {noRoom && (
                      <p className="gop__day" id={`gop-day-${i}`}>
                        Buổi đó hết chỗ, sẽ vào Chưa xếp
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              className="btn btn--primary chon__xong"
              disabled={ticked.size === 0}
              onClick={() => {
                onMerge(ticked);
                close();
              }}
            >
              Gộp {ticked.size} thay đổi
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
