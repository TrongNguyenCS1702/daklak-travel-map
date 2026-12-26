/** Còn lâu mới phải đi: nói còn trống bao lâu và rủ vài chỗ vừa kịp. */
import type { Place } from '../../data/types';
import { fmtMinutes } from '../../lib/format';
import type { FreeIdea, FreeTime } from '../../lib/freeTime';
import { fmtClock } from '../../lib/timeline';
import { IdeaRows, type IdeaRow } from '../plan/IdeaList';
import { round5 } from './wording';

export interface FreeBlockProps {
  free: FreeTime;
  /** Tên điểm kế. */
  next: string;
  placeOf: (id: string) => Place | undefined;
  onAdd: (idea: FreeIdea) => void;
  onOpenPlace: (id: string) => void;
  onMore?: () => void;
}

export default function FreeBlock({ free, next, placeOf, onAdd, onOpenPlace, onMore }: FreeBlockProps) {
  const span = `còn trống ${fmtMinutes(round5(free.minutes))} trước ${next}.`;
  const rows = free.ideas.flatMap((idea): IdeaRow[] => {
    const place = placeOf(idea.id);
    if (!place) return [];
    const drive = idea.extraMin > 0 ? `Lái thêm ${fmtMinutes(idea.extraMin)}` : 'Không phải vòng';
    const until = idea.until === undefined ? '' : `, mở tới ${fmtClock(idea.until)}`;
    return [{ place, meta: drive + until, onAdd: () => onAdd(idea) }];
  });
  return (
    <div className="hn__ranh">
      <p>
        {free.finishMin === undefined ? span[0].toUpperCase() + span.slice(1) : `Chơi xong khoảng ${fmtClock(round5(free.finishMin))}, ${span}`}
      </p>
      {free.early && (
        <p>
          {free.early.allDay
            ? `Đi sớm cũng được, ${next} mở cả ngày.`
            : free.early.until === undefined
              ? `Đi sớm cũng được, nhưng chưa rõ giờ mở của ${next}.`
              : `Đi sớm cũng được, ${next} mở tới ${fmtClock(free.early.until)}.`}
        </p>
      )}
      {rows.length > 0 && <IdeaRows rows={rows} onOpen={onOpenPlace} addText="Thêm" />}
      {rows.length > 0 && free.more && onMore && (
        <button type="button" className="nut-chu" onClick={onMore}>
          Xem thêm gợi ý
        </button>
      )}
    </div>
  );
}
