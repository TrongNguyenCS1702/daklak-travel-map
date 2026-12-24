import { fmtClock } from '../../lib/timeline';
import { useBoard } from './board';

/** Khoảng trống giữa sáng và chiều: chỉ để thấy, không phải mục của lịch. */
export default function LunchBreak({ from, to }: { from: number; to: number }) {
  const { openGuide } = useBoard();
  return (
    <p className="nghitrua">
      <b>Nghỉ trưa</b>
      <span>{`${fmtClock(from)}–${fmtClock(to)}`}</span>
      <a
        href="#/cam-nang/an-gi"
        onClick={(e) => {
          if (!openGuide || e.ctrlKey || e.metaKey || e.shiftKey) return;
          e.preventDefault();
          openGuide('an-gi');
        }}
      >
        Ăn gì gần đây
      </a>
    </p>
  );
}
