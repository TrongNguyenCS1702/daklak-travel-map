/** Một dòng nhẹ trên cùng: đang mất mạng, hoặc có bản mới. Không che gì, không tự tải lại. */
import { useEffect, useState } from 'react';
import './offline.css';
import { startServiceWorker, type FoundUpdate } from './register';
import { useOnline } from './useOnline';

export default function OfflineNotice({ watch = startServiceWorker }: { watch?: (found: FoundUpdate) => void }) {
  const online = useOnline();
  const [apply, setApply] = useState<(() => void) | null>(null);
  useEffect(() => watch((next) => setApply(() => next)), []);
  return (
    <div className="mang">
      <p role="status">
        {!online && <span>Đang mất mạng. Lịch, cẩm nang và số khẩn cấp vẫn xem được; bản đồ có thể trống. </span>}
        {apply && <span>Có bản mới.</span>}
      </p>
      {apply && (
        <button type="button" className="btn btn--ghost" onClick={apply}>
          Tải lại
        </button>
      )}
    </div>
  );
}
