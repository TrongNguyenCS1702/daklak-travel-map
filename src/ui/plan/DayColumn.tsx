import { Fragment } from 'react';
import { activeSlotKeys, DEFAULT_DAY_START, setDayStart, type DayNumber } from '../../lib/itinerary';
import { dayRouteUrl } from '../../lib/mapsLink';
import { planStops } from '../../lib/planStops';
import { fmtClock, slotStart, slotTimeline } from '../../lib/timeline';
import { dayLabel } from '../../lib/tripDate';
import Icon from '../Icon';
import LunchBreak from './LunchBreak';
import { useBoard } from './board';
import SlotBlock from './SlotBlock';
import ThumbCredits from './ThumbCredits';

/** 5:00 tới 10:00, cách nhau nửa tiếng. */
const STARTS = Array.from({ length: 11 }, (_, i) => 300 + i * 30);

export default function DayColumn({ day }: { day: DayNumber }) {
  const { plan, places: all, byId, drive, edit } = useBoard();
  const keys = activeSlotKeys(plan.days).filter((k) => k.startsWith(`${day}-`));
  const stops = planStops(plan, all).filter((s) => s.day === day);
  const orders = new Map(stops.map((s) => [s.id, s.order]));
  const places = stops.map((s) => byId.get(s.id)!).filter(Boolean);
  // Vị trí chỉ đoán được tới xã thì không đưa vào chỉ đường.
  const unsure = places.filter((p) => p.coordPrecision === 'xa');
  const sure = places.filter((p) => p.coordPrecision !== 'xa');
  const route = sure.length ? dayRouteUrl(sure) : null;
  const start = plan.dayStart?.[day] ?? DEFAULT_DAY_START;
  const starts = STARTS.includes(start) ? STARTS : [...STARTS, start].sort((a, b) => a - b);
  // Đường về chỉ được tính khi buổi cuối ngày có điểm.
  const noWayBack = places.length > 0 && !plan.slots[keys[keys.length - 1]]?.length;

  // Khoảng thật giữa lúc xong buổi sáng và lúc buổi chiều bắt đầu; dưới nửa tiếng thì thôi.
  const lunchFrom = keys.includes(`${day}-chieu`) ? slotTimeline(plan, `${day}-sang`, all, drive).at(-1)?.leaveMin : undefined;
  const lunchTo = lunchFrom === undefined ? 0 : slotStart(plan, `${day}-chieu`, all, drive);

  return (
    <section className={`ngay ngay--${day}`}>
      <div className="ngay__dau">
        <h3>
          Ngày {day}
          {/* "Ngày 1, thứ Bảy 16/1": phần ngày thật chữ nhỏ hơn. */}
          {plan.startDate && <small>{dayLabel(plan, day).slice(`Ngày ${day}`.length)}</small>}
          {keys.length === 1 && <small className="ngay__nua"> nửa ngày</small>}
        </h3>
        <select
          className="ngay__gio"
          aria-label={`Giờ xuất phát ngày ${day}`}
          value={start}
          onChange={(e) => {
            const at = Number(e.target.value);
            edit(setDayStart(plan, day, at), `Ngày ${day} xuất phát ${fmtClock(at)}.`);
          }}
        >
          {starts.map((m) => (
            <option key={m} value={m}>
              Xuất phát {fmtClock(m)}
            </option>
          ))}
        </select>
      </div>
      {keys.map((k) => (
        <Fragment key={k}>
          {k === `${day}-chieu` && lunchFrom !== undefined && lunchTo - lunchFrom >= 30 && <LunchBreak from={lunchFrom} to={lunchTo} />}
          <SlotBlock slotKey={k} orders={orders} />
        </Fragment>
      ))}
      <ThumbCredits ids={keys.flatMap((k) => plan.slots[k] ?? [])} />
      {noWayBack && <p className="ngay__ghi">Chưa tính đường về.</p>}
      {route && (
        <a className="btn ngay__map" href={route.url} target="_blank" rel="noreferrer noopener">
          <Icon name="chi-duong" size={20} />
          Mở Google Maps ngày {day}
        </a>
      )}
      {unsure.length > 0 && (
        <p className="ngay__ghi">Đường đi bỏ qua {unsure.map((p) => p.name).join(', ')} vì chưa rõ vị trí.</p>
      )}
      {!!route?.omitted && (
        <p className="ngay__ghi">
          Google Maps chỉ nhận tối đa 9 điểm dừng, nên {route.omitted} điểm cuối của ngày {day} chưa có trong link.
        </p>
      )}
    </section>
  );
}
