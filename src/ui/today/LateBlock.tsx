/** Đang trễ: nói hậu quả trước, rồi một cách sửa. */
import type { Going } from './wording';
import { consequence } from './wording';
import DropButton from './DropButton';

export default function LateBlock({ view, nameOf, onDrop }: { view: Going; nameOf: (id: string) => string; onDrop?: (id: string) => void }) {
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
