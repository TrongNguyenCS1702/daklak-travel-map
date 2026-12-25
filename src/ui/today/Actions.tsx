/** Hai nút dính đáy: Gọi (khi có số) và việc chính, thường là Chỉ đường. */
import type { Place } from '../../data/types';
import { directionsUrl, HOME_DIRECTIONS_URL } from '../../lib/mapsLink';
import Icon from '../Icon';

export interface ActionsProps {
  /** Điểm kế; null là hết điểm, undefined là mục riêng không có toạ độ. */
  place: Place | null | undefined;
  /** Đã bấm Chỉ đường. */
  onDepart: () => void;
  /** Không có khi chỉ xem. */
  onDoneOwn?: () => void;
}

export default function Actions({ place, onDepart, onDoneOwn }: ActionsProps) {
  // Ghi sau khi trình duyệt đã đi theo link: vẽ lại ngay thì link đã trỏ sang điểm khác.
  const depart = () => void setTimeout(onDepart, 0);
  return (
    <div className="hn__chan">
      {place?.phone && (
        <a className="btn btn--phu hn__goi" href={`tel:${place.phone.replace(/[^\d+]/g, '')}`}>
          Gọi
        </a>
      )}
      {place === undefined ? (
        onDoneOwn && <button type="button" className="btn btn--primary" onClick={onDoneOwn}>
          Xong, xem điểm kế tiếp
        </button>
      ) : (
        <a className="btn btn--primary" href={place ? directionsUrl(place) : HOME_DIRECTIONS_URL} target="_blank" rel="noreferrer noopener" onClick={depart}>
          <Icon name="chi-duong" size={24} />
          {place ? 'Chỉ đường' : 'Chỉ đường về'}
        </a>
      )}
    </div>
  );
}
