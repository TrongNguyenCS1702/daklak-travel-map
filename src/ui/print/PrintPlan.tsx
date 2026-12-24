/**
 * Bản in lịch trình. Chỉ có trên trang trong lúc in (nút "In lịch trình" hay Ctrl+P), nên trình đọc
 * màn hình không bao giờ đọc nó ở trang thường. Gắn thẳng vào body để CSS in giấu được cả app.
 */
import { useEffect, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import type { Place } from '../../data/types';
import { driveMinutes } from '../../lib/driveTime';
import type { Plan } from '../../lib/itinerary';
import { printData, type PrintItem } from '../../lib/printPlan';
import './print.css';

export interface PrintPlanProps {
  plan: Plan;
  places: Place[];
  /** "Lịch được gửi cho bạn", "Lịch gợi ý, chưa lưu". */
  status?: string;
  drive?: (a: string, b: string) => number;
}

function Item({ item }: { item: PrintItem }) {
  return (
    <li className="in__muc">
      {item.drive && <p className="in__lai">{item.drive}</p>}
      <p className="in__dong">
        {item.time && <b className="in__gio">{item.time}</b>}
        <b>{item.name}</b>
        <span>{item.duration}</span>
      </p>
      {item.address && <p>Địa chỉ: {item.address}</p>}
      {item.phone && <p>Điện thoại: {item.phone}</p>}
      {item.flags.map((f) => (
        <p key={f}>Lưu ý: {f}.</p>
      ))}
      {item.note && <p className="in__ghi">Ghi chú: {item.note}</p>}
    </li>
  );
}

export default function PrintPlan({ plan, places, status, drive = driveMinutes }: PrintPlanProps) {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    // Trình duyệt chụp trang ngay sau sự kiện này nên phải vẽ xong tại chỗ.
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);
  if (!printing) return null;

  const data = printData(plan, places, `${window.location.origin}${window.location.pathname}`, drive);
  return createPortal(
    <div className="in">
      <h1>{data.title}</h1>
      <p>{[data.dates, `${data.people} người`, status].filter(Boolean).join(' · ')}</p>
      {data.days.map((d) => (
        <section key={d.day} className="in__ngay">
          <h2>{d.label}</h2>
          {d.warnings.map((w) => (
            <p key={w} className="in__canh">
              {w}
            </p>
          ))}
          {d.items.length === 0 ? (
            <p>Chưa có gì.</p>
          ) : (
            <ol>
              {d.items.map((item) => (
                <Item key={item.id} item={item} />
              ))}
            </ol>
          )}
          {d.back && <p className="in__lai">{d.back}</p>}
        </section>
      ))}
      {data.unscheduled.length > 0 && (
        <section className="in__ngay">
          <h2>Chưa xếp</h2>
          <ol>
            {data.unscheduled.map((item) => (
              <Item key={item.id} item={item} />
            ))}
          </ol>
        </section>
      )}
      <footer className="in__chan">
        <p>
          Mở lịch này: <a href={data.link}>{data.link}</a>
        </p>
        <p>
          Giờ lái xe là ước tính.
          {data.checked && ` Thông tin địa điểm kiểm tra ngày ${data.checked}, nên hỏi lại trước khi đi.`}
        </p>
      </footer>
    </div>,
    document.body,
  );
}
