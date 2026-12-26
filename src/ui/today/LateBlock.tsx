/** Đang trễ: nói hậu quả trước, rồi một cách sửa. */
import type { Going } from './wording';
import { consequence } from './wording';
import DropButton from './DropButton';

/** Tour chạy đúng giờ đang trễ. */
export interface LateTour {
  phone?: string;
  /** Giờ chuyến chiều, khi có nguồn. */
  afternoon?: string;
  /** Không có khi chỉ xem, hay chiều không còn kịp. */
  onMove?: () => void;
}

export interface LateBlockProps {
  view: Going;
  nameOf: (id: string) => string;
  onDrop?: (id: string) => void;
  tour?: LateTour;
}

export default function LateBlock({ view, nameOf, onDrop, tour: late }: LateBlockProps) {
  const next = view.stops[view.nextIndex!];
  const { lead, rest, bad } = consequence(view, nameOf);
  const { dropToCatchUp: drop, rescues, dropGainMin, savesFromClosing, closesAt, tour } = view;
  // Chưa mở cửa thì đợi được, không phải lý do để bỏ.
  const skip = bad && view.nextOpen?.state === 'dong' && view.nextOpen.opensAt === undefined;
  return (
    <div className={`hn__bao${bad ? ' hn__bao--nang' : ''}`}>
      <p>
        <b>{lead}</b>
        {rest && ` ${rest}`}
      </p>
      {late?.phone && (
        <a className="hn__goi-tre" href={`tel:${late.phone.replace(/[^\d+]/g, '')}`}>
          Gọi báo trễ
        </a>
      )}
      {late?.afternoon && late.onMove ? (
        <button type="button" onClick={late.onMove}>
          Chuyển tour sang chiều
          <small>tour chiều lúc {late.afternoon}, gọi hỏi còn suất không</small>
        </button>
      ) : (
        late && !late.afternoon && <p>Gọi hỏi còn suất chiều không.</p>
      )}
      {!onDrop ? null : drop ? (
        <DropButton drop={{ dropToCatchUp: drop, rescues: rescues!, dropGainMin: dropGainMin!, savesFromClosing, closesAt, tour }} nameOf={nameOf} onDrop={onDrop} />
      ) : (
        // Tới nơi đã đóng cửa thì không đi nữa là cách sửa duy nhất.
        skip && (
          <button type="button" onClick={() => onDrop(next.id)}>
            Bỏ {nameOf(next.id)}
          </button>
        )
      )}
    </div>
  );
}
