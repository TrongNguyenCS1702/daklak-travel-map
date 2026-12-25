/** Ba dải ngày: mỗi ngày một dải vải, đoạn hoa văn là lúc chơi, hai sợi chỉ là lúc lái. */
import {
  activeSlotKeys,
  DEFAULT_DAY_START,
  slotLoad,
  type DayNumber,
} from '../../lib/itinerary';
import { fmtClock, slotTimeline } from '../../lib/timeline';
import { dayLabel } from '../../lib/tripDate';
import { itemName, useBoard } from './board';

const AXIS_END = 1290;
/** Ngày nửa buổi hết sau buổi trưa. */
const HALF_END = 810;
const MARKS: [string, number][] = [['Sáng', 450], ['Trưa', 660], ['Chiều', 810], ['Tối', 1080]];

export interface DayTabsProps {
  days: DayNumber[];
  /** Ngày đang xem; 0 là đang xem cả các ngày cạnh nhau. */
  active: number;
  onPick: (day: DayNumber) => void;
}

export default function DayTabs({ days, active, onPick }: DayTabsProps) {
  const { plan, places, byId, drive } = useBoard();
  const origin = Math.min(DEFAULT_DAY_START, ...days.map((d) => plan.dayStart?.[d] ?? DEFAULT_DAY_START));
  const pct = (min: number) => (Math.max(0, Math.min(min - origin, AXIS_END - origin)) / (AXIS_END - origin)) * 100;
  const box = (a: number, b: number) => ({ left: `${pct(a)}%`, width: `${pct(b) - pct(a)}%` });

  return (
    <div className="dais">
      <div className="truc" aria-hidden="true">
        {MARKS.map(([name, at]) => (
          <span key={name} style={{ left: `${pct(at)}%` }}>
            {name}
          </span>
        ))}
      </div>
      {days.map((day) => {
        const keys = activeSlotKeys(plan.days).filter((k) => k.startsWith(`${day}-`));
        const slots = keys.map((k) => ({
          k,
          times: slotTimeline(plan, k, places, drive),
          load: slotLoad(plan, k, places, drive),
        }));
        const times = slots.flatMap((s) => s.times);
        // Đường về nằm ở buổi cuối cùng có điểm.
        const home = slots.flatMap((s) => s.load.legs).find((l) => l.to === 'bmt')?.minutes ?? 0;
        const end = (times[times.length - 1]?.leaveMin ?? 0) + home;
        // Quá dưới 15 phút chỉ là sát giờ, không tô đỏ.
        const over = slots.some((s) => s.load.usedMin - s.load.capacityMin >= 15);
        const label = times.length
          ? `${dayLabel(plan, day)}, ${times.length} điểm, từ ${fmtClock(plan.dayStart?.[day] ?? DEFAULT_DAY_START)} tới ${fmtClock(end)}${over ? ', có buổi quá giờ' : ''}`
          : `${dayLabel(plan, day)}, trống`;
        const half = !keys.includes(`${day}-chieu`);
        return (
          <button
            key={day}
            type="button"
            className="dai-hang"
            data-drop-day={day}
            aria-pressed={active === day}
            aria-label={label}
            onClick={() => onPick(day)}
          >
            <b>Ngày {day}</b>
            <span
              className={`dai dai--${day}${times.length ? '' : ' dai--trong'}`}
              style={half ? { backgroundSize: `${pct(HALF_END)}% 100%` } : undefined}
            >
              {times.map((t) => [
                t.driveMin > 0 && <i key={`l-${t.id}`} className="di" style={box(t.arriveMin - t.driveMin, t.arriveMin)} />,
                <i key={t.id} className="det" style={box(t.startMin, t.leaveMin)} title={itemName(plan, byId, t.id)} />,
              ])}
              {home > 0 && <i className="di" style={box(end - home, end)} />}
              {slots.map((s) => {
                const stop = s.times[s.times.length - 1]?.leaveMin;
                return (
                  s.load.usedMin - s.load.capacityMin >= 15 &&
                  stop !== undefined && (
                    <i key={s.k} className="qua" style={box(stop - (s.load.usedMin - s.load.capacityMin), stop)} />
                  )
                );
              })}
              {half && <em style={{ left: `${pct(HALF_END) + 4}%` }}>Hết chuyến</em>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
