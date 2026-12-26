import { useState } from 'react';
import type { Plan } from '../../lib/itinerary';
import { parseDate, shortDate } from '../../lib/tripDate';

const KEY = 'dl-hoi-ngay';

/** Đã bấm "Để sau" trong phiên này. */
export function askedDate(): boolean {
  try {
    return window.sessionStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

function askLater(): void {
  try {
    window.sessionStorage.setItem(KEY, '1');
  } catch {
    /* storage bị chặn: lần nhận lịch sau hỏi lại */
  }
}

export interface AskDateProps {
  plan: Plan;
  /** Trả về false nếu lịch không được đổi. */
  onDate: (plan: Plan, label: string) => boolean;
  onLater: () => void;
}

/** Một dòng ngay sau khi nhận lịch: có ngày đi thì mới có thời tiết, giờ mở cửa đúng thứ và màn Hôm nay. */
export default function AskDate({ plan, onDate, onLater }: AskDateProps) {
  // Ô giữ chữ riêng: lúc đang gõ dở năm thì chưa ghi vào lịch.
  const [text, setText] = useState('');
  const pick = (value: string) => {
    setText(value);
    const date = parseDate(value);
    if (date && !onDate({ ...plan, startDate: value }, `Đã chọn ngày đi ${shortDate(date)}.`)) setText('');
  };
  return (
    <div className="hoi-ngay">
      <label>
        <b>Đi ngày nào?</b>
        <input type="date" value={text} onChange={(e) => pick(e.target.value)} />
      </label>
      <button
        type="button"
        className="nut-chu"
        onClick={() => {
          askLater();
          onLater();
        }}
      >
        Để sau
      </button>
    </div>
  );
}
