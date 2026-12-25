/** Một cách sửa khi trễ: bỏ một điểm, nói rõ cứu được điểm nào. */
import { fmtMinutes } from '../../lib/format';
import { fmtClock } from '../../lib/timeline';
import type { Drop } from '../../lib/today';

export default function DropButton({ drop, nameOf, onDrop }: { drop: Drop; nameOf: (id: string) => string; onDrop: (id: string) => void }) {
  return (
    <button type="button" onClick={() => onDrop(drop.dropToCatchUp)}>
      Bỏ {nameOf(drop.dropToCatchUp)}, kịp lại {fmtMinutes(drop.dropGainMin)}
      <small>
        {drop.tour
          ? `để kịp tour lúc ${fmtClock(drop.closesAt!)}`
          : `để tới ${nameOf(drop.rescues)} ${drop.savesFromClosing ? 'trước giờ đóng cửa' : 'đúng giờ'}`}
      </small>
    </button>
  );
}
