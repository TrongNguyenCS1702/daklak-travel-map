/** Ngoài ngày đi: nói vì sao đang xem thử, đổi ngày, và chọn ngày đi nếu chưa chọn. */
import { useState } from 'react';
import type { DayNumber, Plan } from '../../lib/itinerary';
import type { TodayState } from '../../lib/today';
import { parseDate, shortDate, tripDays } from '../../lib/tripDate';

export interface PreviewProps {
  phase: Exclude<TodayState['phase'], 'dang-di'>;
  plan: Plan;
  day: DayNumber;
  onDay: (day: DayNumber) => void;
  onDate: (plan: Plan, label: string) => void;
}

export default function Preview({ phase, plan, day, onDay, onDate }: PreviewProps) {
  const [date, setDate] = useState('');
  const pick = (value: string) => {
    setDate(value);
    const picked = parseDate(value);
    if (picked) onDate({ ...plan, startDate: value }, `Đã chọn ngày đi ${shortDate(picked)}.`);
  };
  return (
    <div className="hn__thu">
      {phase === 'chua-chon-ngay' && (
        <>
          <p>Chọn ngày đi để màn này tự mở đúng hôm đó.</p>
          <label>
            Chọn ngày đi
            <input type="date" value={date} onChange={(e) => pick(e.target.value)} />
          </label>
        </>
      )}
      <p>
        {phase !== 'chua-chon-ngay' && <b>{phase === 'chua-toi' ? 'Chưa tới ngày đi.' : 'Chuyến đi xong rồi.'}</b>} Đang xem thử
        Ngày {day}.
      </p>
      <div className="hn__ngay">
        {tripDays(plan)
          .filter((d) => d !== day)
          .map((d) => (
            <button key={d} type="button" onClick={() => onDay(d)}>
              Ngày {d}
            </button>
          ))}
      </div>
    </div>
  );
}
