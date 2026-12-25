/** "Thêm vào lịch của điện thoại": tải file .ics của lịch trình; dùng ở Lịch trình và Chuẩn bị. */
import { useEffect, useId, useState } from 'react';
import { PLACES } from '../../data/places';
import type { Place } from '../../data/types';
import { driveMinutes } from '../../lib/driveTime';
import { planToIcs } from '../../lib/ics';
import { activeSlotKeys, type Plan } from '../../lib/itinerary';
import './ics.css';

export interface IcsButtonProps {
  plan: Plan;
  places?: Place[];
  drive?: (a: string, b: string) => number;
}

export default function IcsButton({ plan, places = PLACES, drive = driveMinutes }: IcsButtonProps) {
  const [done, setDone] = useState(false);
  const noteId = useId();
  useEffect(() => setDone(false), [plan]);
  const why = !activeSlotKeys(plan.days).some((k) => plan.slots[k]?.length)
    ? 'Lịch chưa có mục nào để thêm.'
    : !plan.startDate
      ? 'Chọn ngày đi trước thì mới thêm được.'
      : null;

  const download = () => {
    const text = planToIcs(plan, places, drive, { now: new Date(), siteUrl: `${location.origin}${location.pathname}` });
    if (!text) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
    link.download = 'chuyen-dak-lak.ics';
    link.click();
    // Để trình duyệt kịp nhận file rồi mới bỏ.
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    setDone(true);
  };

  return (
    <div className="ics">
      <button type="button" className="ics__nut" disabled={why !== null} aria-describedby={why ? noteId : undefined} onClick={download}>
        Thêm vào lịch của điện thoại (.ics)
      </button>
      {why && <p id={noteId}>{why}</p>}
      <p role="status">{done ? 'Đã tải file. Mở file đó để thêm vào lịch.' : ''}</p>
    </div>
  );
}
