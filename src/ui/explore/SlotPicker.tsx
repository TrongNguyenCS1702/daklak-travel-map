import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { SLOTS, type Place } from '../../data/types';
import { fmtMinutes } from '../../lib/format';
import { placeAt, type Plan, type SlotKey } from '../../lib/itinerary';
import { stayText } from '../../lib/placeText';
import { isSunsetSpot } from '../../lib/sunset';
import { tourNote } from '../../lib/timeline';
import { dayOf, slotText, SLOT_NAME } from './planText';
import { slotOptions, suggestSlot, type SlotOption } from './slotOptions';
import { useBackLayer } from './useBackLayer';
import './picker.css';

export interface SlotPickerProps {
  place: Place;
  plan: Plan;
  known: Place[];
  drive: (a: string, b: string) => number;
  onPick: (slot: SlotKey) => void;
  onClose: () => void;
  /** Chỗ nhận focus khi nút đã mở lớp này không còn. */
  fallbackFocus?: () => HTMLElement | null | undefined;
  /** Lịch đang xem là lịch gợi ý chưa nhận. */
  trial?: boolean;
}

const FOCUSABLE = 'button:not(:disabled)';
const freeText = (min: number) => (min < 0 ? `quá ${fmtMinutes(-min)}` : fmtMinutes(min));

const cellLabel = (o: SlotOption) =>
  [
    `${slotText(o.key)}: ${o.freeMin < 0 ? freeText(o.freeMin) : `${freeText(o.freeMin)} trống`}`,
    `${o.count} điểm`,
    o.fits ? '' : 'không đủ giờ',
    o.shut ?? o.opens ?? '',
    o.current ? 'đang xếp ở đây' : '',
  ]
    .filter(Boolean)
    .join(', ');

/** Lớp chọn buổi: lưới ngày x buổi. Ô không đủ giờ vẫn chọn được. */
export default function SlotPicker({ place, plan, known, drive, onPick, onClose, fallbackFocus, trial }: SlotPickerProps) {
  const options = slotOptions(plan, place, known, drive);
  const [chosen, setChosen] = useState<SlotKey>(() => suggestSlot(options, place.bestSlot, place.durationMin, isSunsetSpot(place)));
  const close = useBackLayer(onClose);
  const dialog = useRef<HTMLDivElement>(null);
  const moving = placeAt(plan, place.id) !== null;
  const days = [...new Set(options.map((o) => dayOf(o.key)))];

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialog.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
    return () => {
      (opener?.isConnected ? opener : fallbackFocus?.())?.focus({ preventScroll: true });
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape') return close();
    if (e.key !== 'Tab') return;
    const all = [...dialog.current!.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const edge = e.shiftKey ? all[0] : all.at(-1);
    // Bấm vào chữ thì focus nằm ở cả hộp: Shift+Tab từ đó cũng không được lọt ra sau.
    const onPanel = e.shiftKey && document.activeElement === dialog.current;
    if (document.activeElement !== edge && !onPanel) return;
    e.preventDefault();
    (e.shiftKey ? all.at(-1) : all[0])?.focus();
  };

  return createPortal(
    <div className="chon" data-nodrag onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="chon__tam" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="chon-ten" onKeyDown={onKeyDown}>
        <div className="chon__dau">
          <h2 id="chon-ten">Xếp vào buổi nào?</h2>
          <button type="button" className="chon__dong" aria-label="Đóng" onClick={close}>
            ✕
          </button>
        </div>
        <p className="chon__mo">
          {[place.name, stayText(place)].filter(Boolean).join(', ')}.{' '}
          {place.bestSlot === 'bat-ky' ? 'Đi buổi nào cũng được.' : `Hợp nhất là buổi ${SLOT_NAME[place.bestSlot]}.`}
        </p>
        {trial && moving && <p className="chon__mo">Đã có trong lịch gợi ý, chọn buổi để chuyển.</p>}
        {place.startsAt && <p className="chon__mo">{tourNote(place.startsAt)}</p>}
        <div className="chon__luoi">
          <span aria-hidden="true">Ngày</span>
          {SLOTS.map((s) => (
            <span key={s} className="chon__cot" aria-hidden="true">
              {SLOT_NAME[s]}
            </span>
          ))}
          {days.map((d) => [
            <span key={d} className={`moc moc--${d}`} aria-hidden="true">
              {d}
            </span>,
            ...SLOTS.map((s) => {
              const o = options.find((x) => x.key === `${d}-${s}`);
              if (!o) {
                return (
                  <span key={`${d}-${s}`} className="chon__khong">
                    Không có
                  </span>
                );
              }
              return (
                <button
                  key={o.key}
                  type="button"
                  className={`chon__o${o.fits && !o.shut ? '' : ' chon__o--chat'}`}
                  aria-pressed={chosen === o.key}
                  aria-label={cellLabel(o)}
                  disabled={o.current}
                  onClick={() => setChosen(o.key)}
                >
                  <b>
                    {o.freeMin < 0 && 'quá '}
                    <span className="chon__gio">{fmtMinutes(Math.abs(o.freeMin))}</span>
                  </b>
                  <span>{o.current ? 'đang ở đây' : o.count === 0 ? 'trống' : `${o.count} điểm`}</span>
                  {o.shut && <span className="chon__dong-cua">{o.shut}</span>}
                  {o.opens && <span>{o.opens}</span>}
                </button>
              );
            }),
          ])}
        </div>
        <p className="chon__chu">
          Số giờ là phần còn trống. Buổi chữ xám không đủ giờ lái và chơi, vẫn xếp được nhưng lịch sẽ báo quá giờ.
        </p>
        <button
          type="button"
          className="btn btn--primary chon__xong"
          onClick={() => {
            onPick(chosen);
            close();
          }}
        >
          {moving ? 'Chuyển sang' : 'Thêm vào'} {slotText(chosen)}
        </button>
      </div>
    </div>,
    document.body,
  );
}
