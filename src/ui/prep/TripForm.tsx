/** Ngày đi, số người, và cảnh báo điểm nghỉ đúng ngày đã xếp. */
import { useEffect, useRef, useState } from 'react';
import { MAX_PEOPLE, type DayNumber, type Plan } from '../../lib/itinerary';
import { closedVisits } from '../../lib/prep';
import { parseDate, shortDate } from '../../lib/tripDate';
import Icon from '../Icon';

export const DEFAULT_PEOPLE = 2;

interface Props {
  plan: Plan;
  /** Trả về false nếu lịch không được đổi. */
  onChangePlan: (plan: Plan, message: string) => boolean | void;
  onOpenPlace: (id: string) => void;
  onOpenDay: (day: DayNumber) => void;
}

export default function TripForm({ plan, onChangePlan, onOpenPlace, onOpenDay }: Props) {
  // Ô giữ chữ riêng: lúc đang gõ dở năm thì chưa ghi vào lịch.
  const [text, setText] = useState(plan.startDate ?? '');
  useEffect(() => setText(plan.startDate ?? ''), [plan.startDate]);
  const people = plan.people ?? DEFAULT_PEOPLE;

  const pickDate = (value: string) => {
    setText(value);
    const date = parseDate(value);
    let taken: boolean | void = true;
    if (date && value !== plan.startDate) taken = onChangePlan({ ...plan, startDate: value }, `Đã chọn ngày đi ${shortDate(date)}`);
    if (!value && plan.startDate) {
      const next = { ...plan };
      delete next.startDate;
      taken = onChangePlan(next, 'Đã bỏ ngày đi');
    }
    // Không được đổi thì ô ngày cũng không giữ ngày vừa chọn.
    if (taken === false) setText(plan.startDate ?? '');
  };
  const fewer = useRef<HTMLButtonElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const count = (next: number) => {
    // Nút vừa bấm sắp bị tắt thì focus sang nút kia.
    if (next <= 1) more.current?.focus();
    if (next >= MAX_PEOPLE) fewer.current?.focus();
    onChangePlan({ ...plan, people: next }, `Chuyến đi ${next} người`);
  };

  return (
    <>
      <div className="cbi-chuyen">
        <label className="cbi-o">
          Ngày đi
          <input type="date" value={text} onChange={(e) => pickDate(e.target.value)} />
        </label>
        <div className="cbi-o" role="group" aria-label="Số người">
          Số người
          <div className="cbi-dem">
            <button ref={fewer} type="button" aria-label="Bớt một người" disabled={people <= 1} onClick={() => count(people - 1)}>
              <Icon name="tru" size={20} />
            </button>
            <output data-testid="so-nguoi">{people}</output>
            <button ref={more} type="button" aria-label="Thêm một người" disabled={people >= MAX_PEOPLE} onClick={() => count(people + 1)}>
              <Icon name="cong" size={20} />
            </button>
          </div>
        </div>
      </div>
      {!plan.startDate && <p className="cbi-moi">Chọn ngày đi để xem thời tiết và đếm việc cần đặt trước.</p>}
      {closedVisits(plan).map((v) => (
        <div key={`${v.placeId}-${v.day}`} className="cbi-canh-bao">
          <p>
            <strong>
              {v.name} nghỉ {v.weekday}
            </strong>
            , mà lịch đang xếp vào {v.label}.
          </p>
          <div className="cbi-nut-hang">
            <button type="button" className="cbi-nut" onClick={() => onOpenDay(v.day)}>
              Xem lịch ngày {v.day}
            </button>
            <button type="button" className="cbi-nut" onClick={() => onOpenPlace(v.placeId)} aria-label={`Xem điểm ${v.name}`}>
              Xem điểm
            </button>
          </div>
        </div>
      ))}
    </>
  );
}
