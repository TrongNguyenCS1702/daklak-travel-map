/** Hai nút dính đáy: Gọi (khi có số) và việc chính, thường là Chỉ đường. */
import type { Place } from '../../data/types';
import { directionsUrl, HOME_DIRECTIONS_URL } from '../../lib/mapsLink';
import Icon from '../Icon';

export interface ActionsProps {
  /** Điểm kế; null là hết điểm, undefined là mục riêng không có toạ độ. */
  place: Place | null | undefined;
  /** Hết điểm mà tối ngủ lại ngoài phố: đường về là đường tới đó. */
  bed?: Place;
  /** Khối trễ đã có nút gọi điểm này ("Gọi báo trễ"). */
  called?: boolean;
  /** Đã tới chỗ ngủ: không còn đường nào để chỉ. */
  asleep?: boolean;
  /** Đã bấm Chỉ đường. */
  onDepart: () => void;
  /** Không có khi chỉ xem. */
  onDoneOwn?: () => void;
}

export default function Actions({ place, bed, asleep, called, onDepart, onDoneOwn }: ActionsProps) {
  // Ghi sau khi trình duyệt đã đi theo link: vẽ lại ngay thì link đã trỏ sang điểm khác.
  const depart = () => void setTimeout(onDepart, 0);
  if (asleep && !bed?.phone) return null;
  const phone = asleep ? bed?.phone : called ? undefined : place?.phone;
  return (
    <div className="hn__chan">
      {phone && (
        <a className="btn btn--phu hn__goi" href={`tel:${phone.replace(/[^\d+]/g, '')}`}>
          Gọi
        </a>
      )}
      {asleep ? null : place === undefined ? (
        onDoneOwn && <button type="button" className="btn btn--primary" onClick={onDoneOwn}>
          Xong, xem điểm kế tiếp
        </button>
      ) : (
        <a className="btn btn--primary" href={place || bed ? directionsUrl((place ?? bed)!) : HOME_DIRECTIONS_URL} target="_blank" rel="noreferrer noopener" onClick={depart}>
          <Icon name="chi-duong" size={24} />
          {place ? 'Chỉ đường' : 'Chỉ đường về'}
        </a>
      )}
    </div>
  );
}
