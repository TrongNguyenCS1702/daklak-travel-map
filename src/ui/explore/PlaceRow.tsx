import type { ReactNode } from 'react';
import { BMT_ORIGIN, type Place } from '../../data/types';
import { fmtMinutes } from '../../lib/format';
import { stayText } from '../../lib/placeText';
import { travelText } from '../../lib/travelText';
import HeartButton from './HeartButton';
import Icon from '../Icon';
import PlacePhoto from './PlacePhoto';
import { badgeText, dayOf, type Where } from './planText';
import { videoInsteadOfPhoto } from './VideoBox';

export interface PlaceRowProps {
  place: Place;
  drive: (a: string, b: string) => number;
  onOpen: (id: string) => void;
  at?: Where | null;
  marked?: boolean;
  eager?: boolean;
  onHover?: (id: string | null) => void;
  /** Nút đứng sau tim, ví dụ ô dấu cộng. */
  children?: ReactNode;
}

/** Dòng gọn: hình nhỏ, tên, một dòng số, tim. Dùng ở danh sách kiểu gọn và màn Hợp ý. */
export default function PlaceRow({ place, drive, onOpen, at, marked, eager, onHover, children }: PlaceRowProps) {
  const day = at && at !== 'unscheduled' ? dayOf(at) : 0;
  return (
    <li
      className={`dd${marked ? ' the--chon' : ''}`}
      data-id={place.id}
      onMouseEnter={() => onHover?.(place.id)}
      onMouseLeave={() => onHover?.(null)}
    >
      <button type="button" className="dd__mo the__mo" onClick={() => onOpen(place.id)}>
        <span className="dd__chu">
          <span className="dd__ten">{place.name}</span>
          <span className="dd__y">
            {at && (
              <span className={`nhan nhan--${day}`}>
                <span className="sr-only">Đã có trong lịch: </span>
                {badgeText(at)}
              </span>
            )}
            <span>
              <Icon name={place.category} size={15} />
              <span className="sr-only">Từ Buôn Ma Thuột </span>
              {[travelText(fmtMinutes(drive(BMT_ORIGIN.id, place.id)), undefined, place), stayText(place)].filter(Boolean).join(', ')}
            </span>
            {place.photos[0]?.illustrative && <span>Ảnh món</span>}
            {videoInsteadOfPhoto(place.id) && <span>Có video</span>}
            {place.unverified && <span>Chưa xác minh còn mở</span>}
          </span>
        </span>
        <span className="dd__anh the__o">
          <PlacePhoto place={place} variant="card" sizes="72px" eager={eager} />
        </span>
      </button>
      <HeartButton id={place.id} name={place.name} />
      {children}
    </li>
  );
}

/** Ghi công cho các ảnh nhỏ đang hiện. */
export function PhotoCredits({ places }: { places: Place[] }) {
  const credits = new Set(places.flatMap((p) => (p.photos[0] ? [`${p.photos[0].credit}, ${p.photos[0].license}`] : [])));
  return credits.size ? <p className="dd__gc">Ảnh: {[...credits].join('; ')}</p> : null;
}
