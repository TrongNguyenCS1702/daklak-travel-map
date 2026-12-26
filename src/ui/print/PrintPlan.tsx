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

const LINGER_MS = 5000;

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
        <p key={f}>Lưu ý: {f.replace(/\.$/, '')}.</p>
      ))}
      {item.note && <p className="in__ghi">Ghi chú: {item.note}</p>}
    </li>
  );
}

export default function PrintPlan({ plan, places, status, drive = driveMinutes }: PrintPlanProps) {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ended = false;
    // iOS Safari bắn afterprint khi bản xem trước còn đang dựng: giữ thêm vài giây, trang bị che thì
    // đợi nó hiện lại. Ở trang thường bản in bị giấu bằng display:none nên giữ lại không ai thấy.
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (document.visibilityState === 'visible') setPrinting(false);
      }, LINGER_MS);
    };
    // Trình duyệt chụp trang ngay sau sự kiện này nên phải vẽ xong tại chỗ.
    const before = () => {
      ended = false;
      clearTimeout(timer);
      flushSync(() => setPrinting(true));
    };
    const after = () => {
      ended = true;
      later();
    };
    const back = () => {
      if (ended && document.visibilityState === 'visible') later();
    };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    document.addEventListener('visibilitychange', back);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
      document.removeEventListener('visibilitychange', back);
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
          Giờ lái xe là ước tính.
          {data.checked && ` Thông tin địa điểm kiểm tra ngày ${data.checked}, nên hỏi lại trước khi đi.`}
        </p>
        <p>
          {/* Link đầy đủ dài hàng chục dòng: chỉ in địa chỉ trang, bấm trong PDF vẫn mở đúng lịch. */}
          Mở lịch này: <a href={data.link}>{data.link.replace(/^https?:\/\//, '').replace(/#.*/, '')}</a>
        </p>
      </footer>
    </div>,
    document.body,
  );
}
