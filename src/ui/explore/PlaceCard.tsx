import { useState } from 'react';
import { BMT_ORIGIN, type Place } from '../../data/types';
import { fmtMinutes } from '../../lib/format';
import { stayText } from '../../lib/placeText';
import Icon from '../Icon';
import HeartButton from './HeartButton';
import PlacePhoto from './PlacePhoto';
import { badgeText, dayOf, type Where } from './planText';
import { CATEGORY_LABEL } from './SearchFilter';
import { videoInsteadOfPhoto } from './VideoBox';

export interface PlaceCardProps {
  place: Place;
  /** Chỗ của điểm trong lịch, null là chưa có. */
  at: Where | null;
  marked: boolean;
  drive: (a: string, b: string) => number;
  onOpen: (id: string) => void;
  onAdd: (place: Place) => void;
  onHover: (id: string | null) => void;
  /** Thẻ nằm ngay trên màn đầu tiên. */
  eager?: boolean;
  /** Đã nằm trong lịch gợi ý chưa nhận: nút là chuyển buổi, không phải thêm. */
  suggested?: boolean;
}

export default function PlaceCard({ place, at, marked, drive, onOpen, onAdd, onHover, eager, suggested }: PlaceCardProps) {
  const day = at && at !== 'unscheduled' ? dayOf(at) : 0;
  const [noPhoto, setNoPhoto] = useState(false);
  const photo = noPhoto ? undefined : place.photos[0];
  const credit = photo && `${photo.illustrative ? 'Ảnh món. ' : 'Ảnh: '}${photo.credit}, `;
  const stay = stayText(place);
  return (
    <li
      className={`the${marked ? ' the--chon' : ''}${at ? '' : ' the--them'}`}
      data-id={place.id}
      onMouseEnter={() => onHover(place.id)}
      onMouseLeave={() => onHover(null)}
    >
      <button
        type="button"
        className="the__mo"
        onClick={() => onOpen(place.id)}
        onFocus={() => onHover(place.id)}
        onBlur={() => onHover(null)}
      >
        {/* Tên đứng đầu để tên nút bắt đầu bằng tên điểm; CSS đưa ảnh lên trên. */}
        <span className="the__ten">{place.name}</span>
        <span className="the__y">
          <span className="the__loai" data-loai={place.category}>
            <Icon name={place.category} size={16} />
            <span>{CATEGORY_LABEL[place.category]}</span>
          </span>
          <span>
            <Icon name="o-to" size={16} />
            <span className="sr-only">{place.board ? 'Đi gồm thuyền từ Buôn Ma Thuột ' : 'Lái từ Buôn Ma Thuột '}</span>
            {fmtMinutes(drive(BMT_ORIGIN.id, place.id))}
          </span>
          {stay && (
            <span>
              <Icon name="dong-ho" size={16} />
              {stay}
            </span>
          )}
        </span>
        <span className="the__o">
          <PlacePhoto place={place} variant="card" eager={eager} onBroken={() => setNoPhoto(true)} />
          <span className="the__nhan">
            {at && (
              <span className={`nhan nhan--${day}`}>
                <span className="sr-only">Đã có trong lịch: </span>
                {badgeText(at)}
              </span>
            )}
            {videoInsteadOfPhoto(place.id) && (
              <span className="nhan nhan--video">
                <Icon name="phat" size={16} />
                Có video
              </span>
            )}
            {place.unverified && <span className="nhan nhan--luu-y">Chưa xác minh</span>}
          </span>
        </span>
      </button>
      {/* Lớp phủ ngoài nút, bấm xuyên qua được: ô đầu cao đúng bằng ảnh, nút dấu cộng nằm ngay dưới, bên phải tên. */}
      <div className="the__phu">
        {/* Bản ghi công đầy đủ kèm liên kết ở trang chi tiết. */}
        <span className="the__gc">{credit && <span><span>{credit}</span><span>{photo.license}</span></span>}</span>
        <HeartButton id={place.id} name={place.name} />
        {!at && (
          <button type="button" className="the__them" aria-label={suggested ? `Đổi buổi cho ${place.name}, đã có trong lịch gợi ý` : `Thêm ${place.name} vào lịch`} onClick={() => onAdd(place)}>
            <Icon name="cong" size={22} />
          </button>
        )}
      </div>
    </li>
  );
}
