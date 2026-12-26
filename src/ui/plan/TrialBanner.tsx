export interface TrialBannerProps {
  onAccept: () => void;
  /** Điện thoại không truyền: nút đó nằm ở hàng ngay dưới. */
  onStartEmpty?: () => void;
}

/** Lần đầu mở: lịch đang xem là gợi ý, chưa lưu. Không tự tắt. */
export default function TrialBanner({ onAccept, onStartEmpty }: TrialBannerProps) {
  return (
    <div className="thu">
      <p>
        <b>Đây là lịch gợi ý, chưa lưu.</b>
        {onStartEmpty && <span> Dùng rồi sửa tiếp, hoặc tự xếp từ đầu.</span>}
      </p>
      <div className="thu__nut">
        {onStartEmpty && (
          <button type="button" className="nut-chu" onClick={onStartEmpty}>
            Tự xếp từ đầu
          </button>
        )}
        <button type="button" className="btn btn--primary" onClick={onAccept}>
          Dùng lịch này
        </button>
      </div>
    </div>
  );
}
