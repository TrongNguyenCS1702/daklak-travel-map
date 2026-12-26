import { useEffect, useRef, useState } from 'react';
import { activeSlotKeys, dayEnds, DEFAULT_DAY_START, setDayStart, type DayNumber, type SlotKey } from '../../lib/itinerary';
import { dayRouteUrl } from '../../lib/mapsLink';
import { planStops } from '../../lib/planStops';
import { fmtClock } from '../../lib/timeline';
import { dayLabel } from '../../lib/tripDate';
import Icon from '../Icon';
import AddOwn from './AddOwn';
import { useBoard } from './board';
import DayTop from './DayTop';
import SlotBlock from './SlotBlock';
import ThumbCredits from './ThumbCredits';
import { useDayView } from './useDayView';

/** 5:00 tới 10:00, cách nhau nửa tiếng. */
const STARTS = Array.from({ length: 11 }, (_, i) => 300 + i * 30);

export default function DayColumn({ day, openGap, onGapOpened }: { day: DayNumber; openGap?: SlotKey; onGapOpened?: () => void }) {
  const { plan, places: all, byId, drive, edit } = useBoard();
  const view = useDayView(day);
  /** undefined: khối mở sẵn; null: đã đóng hết. Mỗi ngày nhiều nhất một khối. */
  const asked = openGap && Number(openGap[0]) === day ? openGap : undefined;
  const [opened, setOpened] = useState<{ slot: SlotKey; near: boolean } | null | undefined>(asked && { slot: asked, near: false });
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!asked) return;
    onGapOpened?.();
    const block = root.current?.querySelector<HTMLElement>(`[data-drop="${asked}"]`);
    if (!block) return;
    block.scrollIntoView?.({ block: 'start' });
    block.querySelector<HTMLElement>('.lap button')?.focus({ preventScroll: true });
  }, []);
  const shown = opened === undefined ? (view.defaultGap && { slot: view.defaultGap, near: false }) : opened;
  const keys = activeSlotKeys(plan.days).filter((k) => k.startsWith(`${day}-`));
  const stops = planStops(plan, all).filter((s) => s.day === day);
  const orders = new Map(stops.map((s) => [s.id, s.order]));
  const places = stops.map((s) => byId.get(s.id)!).filter(Boolean);
  // Vị trí chỉ đoán được tới xã thì không đưa vào chỉ đường.
  const unsure = places.filter((p) => p.coordPrecision === 'xa');
  const sure = places.filter((p) => p.coordPrecision !== 'xa');
  const ends = dayEnds(plan, day, all);
  const bed = (id: string) => (byId.get(id)?.coordPrecision === 'xa' ? undefined : byId.get(id));
  const route = sure.length ? dayRouteUrl(sure, bed(ends.from), bed(ends.to)) : null;
  const boat = sure.filter((p) => p.board);
  const start = plan.dayStart?.[day] ?? DEFAULT_DAY_START;
  const starts = STARTS.includes(start) ? STARTS : [...STARTS, start].sort((a, b) => a - b);
  return (
    <section ref={root} className={`ngay ngay--${day}`}>
      <div className="ngay__dau">
        <h3 tabIndex={-1}>
          Ngày {day}
          {/* "Ngày 1, thứ Bảy 16/1": phần ngày thật chữ nhỏ hơn. */}
          {plan.startDate && <small>{dayLabel(plan, day).slice(`Ngày ${day}`.length)}</small>}
          {!keys.includes(`${day}-chieu`) && <small className="ngay__nua"> nửa ngày</small>}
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
      <DayTop day={day} view={view} />
      {keys.map((k) => (
        <SlotBlock
          key={k}
          slotKey={k}
          orders={orders}
          view={view}
          open={shown?.slot === k}
          near={shown?.slot === k && shown.near}
          onOpen={(open, near = false) => setOpened(open ? { slot: k, near } : null)}
        />
      ))}
      <AddOwn slots={keys} />
      <ThumbCredits ids={keys.flatMap((k) => plan.slots[k] ?? [])} />
      {route && (
        <a className="btn ngay__map" href={route.url} target="_blank" rel="noreferrer noopener">
          <Icon name="chi-duong" size={20} />
          Mở Google Maps ngày {day}
        </a>
      )}
      {boat.length > 0 && (
        <p className="ngay__ghi">
          Chỉ đường tới {boat.map((p) => p.name).join(', ')} dẫn đến {boat[0].board!.label} (vị trí ước chừng).
        </p>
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
