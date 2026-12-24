import type { ReactNode } from 'react';

/** Dải thông báo nằm trên bản đồ, đẩy nội dung xuống chứ không che. */
export default function PlanNotice({ message, children }: { message: string; children: ReactNode }) {
  return (
    <div className="plan-notice" role="status">
      <p>{message}</p>
      <div className="plan-notice__actions">{children}</div>
    </div>
  );
}
