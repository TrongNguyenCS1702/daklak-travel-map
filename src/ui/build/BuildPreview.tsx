/** Lịch xem trước: câu tổng, rồi mỗi ngày một dải vải và tên các điểm. */
import { PLACES } from '../../data/places';
import type { Slot } from '../../data/types';
import type { BuildResult, LeftWhy } from '../../lib/buildPlan';
import { daySummary } from '../../lib/daySummary';
import { driveMinutes } from '../../lib/driveTime';
import { fmtMinutes } from '../../lib/format';
import { activeSlotKeys, DEFAULT_DAY_START, isCustom, slotLoad, type DayNumber, type Plan } from '../../lib/itinerary';
import { dayStops, slotTimeline } from '../../lib/timeline';
import { tripDays } from '../../lib/tripDate';
import { shortName } from '../../map/clusters';

const AXIS_END = 1290;
const SLOTS: [Slot, string][] = [['sang', 'Sáng'], ['trua', 'Trưa'], ['chieu', 'Chiều'], ['toi', 'Tối']];
/** Ngày nửa buổi hết sau buổi trưa. */
const HALF_END = 810;

const WHY: Record<LeftWhy, string> = {
  'het-gio': 'không vừa giờ',
  'dong-cua': 'đóng cửa hôm đó',
  'qua-xa': 'xa quá, đi riêng thì hơn',
  'chua-chac': 'chưa chắc còn mở',
};

const nameOf = (id: string) => shortName(PLACES.find((p) => p.id === id)?.name ?? id);

function Strip({ plan, day }: { plan: Plan; day: DayNumber }) {
  const origin = Math.min(DEFAULT_DAY_START, ...tripDays(plan).map((d) => plan.dayStart?.[d] ?? DEFAULT_DAY_START));
  const pct = (min: number) => (Math.max(0, Math.min(min - origin, AXIS_END - origin)) / (AXIS_END - origin)) * 100;
  const box = (a: number, b: number) => ({ left: `${pct(a)}%`, width: `${pct(b) - pct(a)}%` });
  const keys = activeSlotKeys(plan.days).filter((k) => k.startsWith(`${day}-`));
  const times = keys.flatMap((k) => slotTimeline(plan, k, PLACES, driveMinutes));
  const home = keys.flatMap((k) => slotLoad(plan, k, PLACES, driveMinutes).legs).find((l) => l.to === 'bmt')?.minutes ?? 0;
  const end = (times.at(-1)?.leaveMin ?? 0) + home;
  const half = !keys.includes(`${day}-chieu`);
  return (
    <span className={`dai dai--${day}${times.length ? '' : ' dai--trong'}`} style={half ? { backgroundSize: `${pct(HALF_END)}% 100%` } : undefined} aria-hidden="true">
      {/* Khoá theo vị trí: đổi câu trả lời thì đoạn cũ trượt sang chỗ mới. */}
      {times.map((t, i) => [
        <i key={`l-${i}`} className="di" style={box(t.arriveMin - t.driveMin, t.arriveMin)} hidden={t.driveMin <= 0} />,
        <i key={`d-${i}`} className="det" style={box(t.startMin, t.leaveMin)} />,
      ])}
      {home > 0 && <i key="ve" className="di" style={box(end - home, end)} />}
      {half && <em style={{ left: `${pct(HALF_END) + 4}%` }}>Hết chuyến</em>}
    </span>
  );
}

/** Màn rộng: tên điểm chia theo buổi, thay cho một dòng tên. CSS chỉ hiện một trong hai. */
function BySlot({ plan, day }: { plan: Plan; day: DayNumber }) {
  const keys = activeSlotKeys(plan.days);
  return (
    <dl className="xl__buoi">
      {SLOTS.filter(([slot]) => keys.includes(`${day}-${slot}`)).map(([slot, label]) => {
        const names = (plan.slots[`${day}-${slot}`] ?? []).filter((id) => !isCustom(plan, id)).map(nameOf);
        return (
          <div key={slot}>
            <dt>{label}</dt>
            {names.length ? names.map((name) => <dd key={name}>{name}</dd>) : <dd className="xl__chua">Chưa có điểm</dd>}
          </div>
        );
      })}
    </dl>
  );
}

export interface BuildPreviewProps {
  built: BuildResult;
  liked: ReadonlySet<string>;
  /** Những gì của mình còn giữ lại sau khi nhận, rỗng là không có gì. */
  kept: string;
}

export default function BuildPreview({ built, liked, kept }: BuildPreviewProps) {
  const { plan, left, sights, matched, short } = built;
  const days = tripDays(plan);
  const stops = days.map((day) => dayStops(plan, day).map((s) => s.id));
  const ids = stops.flat();
  const drive = days.reduce((sum, day) => sum + daySummary(plan, day, { places: PLACES, drive: driveMinutes }).driveMin, 0);
  const meals = ids.filter((id) => PLACES.find((p) => p.id === id)?.category === 'an-uong').length;
  const hearted = ids.filter((id) => liked.has(id)).length;
  return (
    <div className="xl__xem">
      <p className="xl__tong" aria-live="polite" data-testid="xl-tong">
        <b>
          {sights} chỗ chơi, {meals} chỗ ăn, lái {fmtMinutes(drive)} cả chuyến.
        </b>
        {hearted > 0 && ` Có ${hearted} điểm bạn đã thả tim.`}
      </p>
      {short && (
        <p className="xl__ghi">
          {matched < sights
            ? `Lịch này có ${matched} chỗ đúng ý bạn, còn lại là chỗ khác gần đường.`
            : 'Lịch này còn chỗ trống, mình không xếp thêm được cho vừa giờ.'}
        </p>
      )}
      {kept && <p className="xl__ghi">Giữ lại {kept} của bạn.</p>}
      {left.length > 0 && (
        <p className="xl__ghi">
          {left.length} điểm không vừa lịch: {left.map((l) => `${nameOf(l.id)} (${WHY[l.why]})`).join(', ')}.
        </p>
      )}
      {days.map((day, i) => (
        <div key={day} className="xl__ngay">
          <b>Ngày {day}</b>
          <Strip plan={plan} day={day} />
          <p>{stops[i].length ? stops[i].map(nameOf).join(', ') : 'Chưa có điểm nào'}</p>
          <BySlot plan={plan} day={day} />
        </div>
      ))}
    </div>
  );
}
