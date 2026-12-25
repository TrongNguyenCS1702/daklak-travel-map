/** Tới một điểm trễ: còn ở được bao lâu thì vẫn kịp. Không giục đi. */
import { fmtMinutes } from '../../lib/format';
import { fmtClock } from '../../lib/timeline';
import type { ShortStay } from '../../lib/today';
import DropButton from './DropButton';
import { round5 } from './wording';

export interface ShortStayNoteProps {
  stay: ShortStay;
  /** Tên điểm kế. */
  next: string;
  nameOf: (id: string) => string;
  onDrop?: (id: string) => void;
}

export default function ShortStayNote({ stay, next, nameOf, onDrop }: ShortStayNoteProps) {
  const late = `Tới trễ ${fmtMinutes(round5(stay.lateBy))}`;
  return (
    <div className="hn__nhe">
      <p>
        {stay.left > 0 ? `${late}, ở đây còn ${fmtMinutes(stay.left)} là kịp lịch.` : `${late}.`} Ở đủ {fmtMinutes(stay.stayMin)} thì tới{' '}
        {next} lúc {fmtClock(round5(stay.fullArrive))}.
      </p>
      {onDrop && stay.drop && <DropButton drop={stay.drop} nameOf={nameOf} onDrop={onDrop} />}
    </div>
  );
}
