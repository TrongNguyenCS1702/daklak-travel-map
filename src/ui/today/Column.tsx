/** Cột cây số: mũ màu ngày ghi giờ, thân ghi nơi tới. */
import type { Place } from '../../data/types';
import { fmtMinutes } from '../../lib/format';
import { fmtClock } from '../../lib/timeline';
import { travelText } from '../../lib/travelText';
import { arrivalOf, capOf, openLine, type Going } from './wording';

export interface ColumnProps {
  view: Going;
  /** Khối trễ bên dưới đã nói đóng cửa. */
  quietClosed?: boolean;
  /** `theo-lich`: lịch được gửi, giờ đúng như lịch. */
  preview: boolean | 'theo-lich';
  leftAt?: number;
  nameOf: (id: string) => string;
  /** Địa điểm có trang riêng; mục của mình thì undefined. */
  placeOf: (id: string) => Place | undefined;
  onOpenPlace: (id: string) => void;
}

export default function Column({ view, quietClosed, preview, leftAt, nameOf, placeOf, onOpenPlace }: ColumnProps) {
  const cap = capOf(view, preview, leftAt, nameOf);
  const next = view.nextIndex === null ? null : view.stops[view.nextIndex];
  const place = next && placeOf(next.id);
  const open = place && openLine(view, place);
  const { tomorrow } = view;
  // Đang đi từ đâu tới: điểm thật liền trước trong ngày, chưa có thì nơi ngủ đêm trước.
  const from = view.stops.slice(0, view.nextIndex ?? 0).map((s) => placeOf(s.id)).filter(Boolean).pop() ?? placeOf(view.from);
  return (
    <section className="cot" tabIndex={-1} aria-label={next ? 'Điểm kế tiếp' : 'Hết điểm trong ngày'}>
      <div className="cot__mu">
        <p>{cap.label}</p>
        <b className={`cot__gio${cap.long ? ' cot__gio--dai' : ''}${cap.name ? ' cot__gio--cho' : ''}`}>{cap.big}</b>
        {cap.sub && <p>{cap.sub}</p>}
      </div>
      <div className="cot__than">
        {next ? (
          <>
            <h3 className="cot__ten">
              {place ? (
                <button type="button" data-today={next.id} onClick={() => onOpenPlace(next.id)}>
                  {place.name}
                </button>
              ) : (
                nameOf(next.id)
              )}
            </h3>
            {place && next.driveMin > 0 && (
              <p>
                <b>{travelText(fmtMinutes(next.driveMin), from, place)},</b> tới khoảng {fmtClock(arrivalOf(view))}
              </p>
            )}
            {open && !(open.bad && quietClosed) && <p className={open.bad ? 'cot__xau' : undefined}>{open.text}</p>}
            {place?.board && <p>Nút Chỉ đường dẫn đến {place.board.label} (vị trí ước chừng), không tới ghim bên kia hồ.</p>}
            {(place?.coordPrecision || place?.unverified) && (
              <p className="cot__nhan">
                {place.coordPrecision && <span className="nhan nhan--luu-y">Vị trí gần đúng</span>}
                {place.unverified && <span className="nhan nhan--luu-y">Chưa xác minh còn mở</span>}
              </p>
            )}
          </>
        ) : (
          <>
            {view.missed.length > 0 && <p className="cot__sot">Còn {view.missed.length} điểm chưa ghé, xem bên dưới.</p>}
            <p>
              {tomorrow
                ? `Mai rời đi lúc ${fmtClock(tomorrow.leaveMin)}, đi ${nameOf(tomorrow.firstId)}.`
                : 'Hết lịch của chuyến đi.'}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
