/** Đang trễ: nói hậu quả trước, rồi một cách sửa. */
import { fmtMinutes } from '../../lib/format';
import { consequence, type Going } from './wording';

export default function LateBlock({ view, nameOf, onDrop }: { view: Going; nameOf: (id: string) => string; onDrop?: (id: string) => void }) {
  const next = view.stops[view.nextIndex!];
  const { lead, rest, bad } = consequence(view, nameOf(next.id));
  const { dropToCatchUp: drop, rescues, dropGainMin } = view;
  return (
    <div className={`hn__bao${bad ? ' hn__bao--nang' : ''}`}>
      <p>
        <b>{lead}</b>
        {rest && ` ${rest}`}
      </p>
      {!onDrop ? null : drop ? (
        <button type="button" onClick={() => onDrop(drop)}>
          Bỏ {nameOf(drop)}, kịp lại {fmtMinutes(dropGainMin!)}
          <small>để tới {nameOf(rescues!)} đúng giờ</small>
        </button>
      ) : (
        // Tới nơi đã đóng cửa thì không đi nữa là cách sửa duy nhất.
        bad && (
          <button type="button" onClick={() => onDrop(next.id)}>
            Bỏ {nameOf(next.id)}
          </button>
        )
      )}
    </div>
  );
}
