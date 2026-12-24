import { useState } from 'react';
import { daysText } from './board';

export interface SuggestButtonProps {
  days: number;
  /** Lịch đang trống thì dùng luôn, không hỏi. */
  empty: boolean;
  onUse: () => void;
}

export default function SuggestButton({ days, empty, onUse }: SuggestButtonProps) {
  const [asking, setAsking] = useState(false);
  if (asking) {
    return (
      <div className="hoi" role="alertdialog" aria-label="Xác nhận thay lịch">
        <p>
          Thay các buổi bằng lịch gợi ý {daysText(days)}? Giờ xuất phát các ngày cũng đổi theo lịch gợi ý. Ghi chú và việc riêng vẫn giữ, và có thể hoàn tác.
        </p>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => {
            onUse();
            setAsking(false);
          }}
        >
          Thay bằng lịch gợi ý
        </button>
        <button type="button" className="nut-chu" onClick={() => setAsking(false)}>
          Giữ lịch của mình
        </button>
      </div>
    );
  }
  return (
    <button type="button" className={empty ? 'btn btn--primary goiy' : 'btn goiy goiy--phu'} onClick={() => (empty ? onUse() : setAsking(true))}>
      Dùng lịch gợi ý
    </button>
  );
}
