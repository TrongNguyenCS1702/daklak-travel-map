import { useBoard } from './board';

/** Đường tắt sang Cẩm nang khi buổi trưa còn trống. */
export default function LunchLink() {
  const { openGuide } = useBoard();
  return (
    <a
      className="buoi__an"
      href="#/cam-nang/an-gi"
      onClick={(e) => {
        if (!openGuide || e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        openGuide('an-gi');
      }}
    >
      Ăn gì gần đây
    </a>
  );
}
