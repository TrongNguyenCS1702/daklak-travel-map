import type { CSSProperties } from 'react';
import { driveMinutes } from '../../lib/driveTime';
import { fmtMinutes } from '../../lib/format';

const PLACES_SHOWN = [
  { id: 'ako-dhong', name: 'Akô Dhông' },
  { id: 'dray-nur', name: 'Thác Dray Nur' },
  { id: 'yok-don-voi', name: 'Yok Đôn' },
  { id: 'cau-treo-buon-don', name: 'Cầu treo Buôn Đôn' },
  { id: 'ho-lak', name: 'Hồ Lắk' },
];

/** Thời gian lái ô tô từ Buôn Ma Thuột, đường dài ngắn theo số phút. */
export default function DriveChart() {
  const rows = PLACES_SHOWN.map((p) => ({ ...p, minutes: driveMinutes('bmt', p.id) })).sort(
    (a, b) => a.minutes - b.minutes,
  );
  const longest = Math.max(...rows.map((r) => r.minutes));
  return (
    <div className="cn-khoi">
      <h5 id="cn-lai-xe">Lái ô tô từ Buôn Ma Thuột (ước tính)</h5>
      <ul className="cn-xa" aria-labelledby="cn-lai-xe">
        {rows.map((r) => (
          <li key={r.id}>
            <span>{r.name}</span>
            <span className="cn-xa__duong">
              <i aria-hidden="true" style={{ '--ti': r.minutes / longest } as CSSProperties} />
              <b>{fmtMinutes(r.minutes)}</b>
            </span>
          </li>
        ))}
      </ul>
      <p className="cn-phu">Tính từ dữ liệu đường OSRM, đã cộng thêm cho đường tỉnh. Đi thực tế có thể lâu hơn.</p>
    </div>
  );
}
