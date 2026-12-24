import { useEffect, useState, type ReactNode } from 'react';

/**
 * Dải thông báo nằm trên cùng, đẩy nội dung xuống chứ không che. Luôn có trong trang (kể cả khi
 * không có gì) để trình đọc màn hình đọc được chữ đặt vào sau; nút nằm ngoài vùng đọc.
 */
export default function PlanNotice({ message, children }: { message: string; children?: ReactNode }) {
  const [shown, setShown] = useState('');
  useEffect(() => setShown(message), [message]);
  return (
    <div className={message ? 'plan-notice' : 'plan-notice plan-notice--an'}>
      <div role="status">{shown && <p>{shown}</p>}</div>
      {message && <div className="plan-notice__actions">{children}</div>}
    </div>
  );
}
