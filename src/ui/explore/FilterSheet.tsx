import { useEffect, useRef, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { SORT_LABEL, type SortKey } from '../../lib/filters';
import { Chip, type ChipInfo } from './FilterBar';
import { useBackLayer } from './useBackLayer';
import './picker.css';

export interface FilterSheetProps {
  categories: ChipInfo[];
  needs: ChipInfo[];
  sort: SortKey;
  onSort: (v: SortKey) => void;
  /** Lịch có điểm thì mới sắp theo lịch được. */
  planned: boolean;
  total: number;
  onClear: () => void;
  onClose: () => void;
}

const FOCUSABLE = 'button:not(:disabled), input:checked';

/** Tấm lọc của điện thoại: áp dụng ngay, đóng bằng cách nào cũng giữ. */
export default function FilterSheet(props: FilterSheetProps) {
  const close = useBackLayer(props.onClose);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialog.current?.focus({ preventScroll: true });
    return () => {
      (opener?.isConnected ? opener : document.querySelector<HTMLElement>('.chip--loc'))?.focus({ preventScroll: true });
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

  return createPortal(
    <div className="chon" data-nodrag onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="chon__tam loc-tam" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="loc-ten" onKeyDown={onKeyDown}>
        <div className="chon__dau">
          <h2 id="loc-ten">Lọc điểm</h2>
          <button type="button" className="loc-tam__bo" onClick={props.onClear}>
            Bỏ lọc
          </button>
          <button type="button" className="chon__dong" aria-label="Đóng" onClick={close}>
            ✕
          </button>
        </div>
        <h3 id="loc-loai">Loại nơi</h3>
        <div className="loc-tam__chip" role="group" aria-labelledby="loc-loai">
          {props.categories.map((c) => (
            <Chip key={c.key} chip={c} count />
          ))}
        </div>
        <h3 id="loc-can">Đang cần</h3>
        <div className="loc-tam__chip" role="group" aria-labelledby="loc-can">
          {props.needs.map((c) => (
            <Chip key={c.key} chip={c} count />
          ))}
        </div>
        <h3 id="loc-xep">Xếp theo</h3>
        <div role="radiogroup" aria-labelledby="loc-xep">
          {(Object.keys(SORT_LABEL) as SortKey[])
            .filter((k) => k !== 'lich' || props.planned)
            .map((k) => (
              <label key={k} className="loc-tam__xep">
                <input type="radio" name="xep" checked={props.sort === k} onChange={() => props.onSort(k)} />
                {SORT_LABEL[k]}
              </label>
            ))}
        </div>
        <button type="button" className="btn btn--primary chon__xong" disabled={props.total === 0} onClick={close}>
          {props.total ? `Xem ${props.total} điểm` : 'Không có điểm nào'}
        </button>
      </div>
    </div>,
    document.body,
  );
}
