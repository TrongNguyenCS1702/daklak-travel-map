import { createContext, useContext } from 'react';
import { flushSync } from 'react-dom';
import { useLikes } from '../../lib/useLikes';
import Icon from '../Icon';

/** Câu báo nổi; `ExploreArea` đưa vào. */
export const NoticeContext = createContext<(text: string) => void>(() => {});

const TOLD_KEY = 'dl-tim-bao';

/** Câu chỉ đường tới bộ lọc, nói đúng một lần. */
function firstTime(): boolean {
  try {
    if (window.localStorage.getItem(TOLD_KEY)) return false;
    window.localStorage.setItem(TOLD_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

export default function HeartButton({ id, name, className = '' }: { id: string; name: string; className?: string }) {
  const { likes, toggle } = useLikes();
  const notice = useContext(NoticeContext);
  const on = likes.ids.includes(id);
  return (
    <button
      type="button"
      className={`nut-tim ${className}`}
      data-tim={id}
      aria-pressed={on}
      aria-label={`${on ? 'Bỏ tim' : 'Thả tim'} ${name}`}
      onClick={(e) => {
        const el = e.currentTarget;
        const root = el.closest('.khu');
        const all = () => [...(root?.querySelectorAll<HTMLElement>('.nut-tim') ?? [])];
        const at = all().indexOf(el);
        flushSync(() => toggle(id));
        if (!on && firstTime()) notice('Đã thả tim. Xem lại ở bộ lọc Đã thả tim.');
        // Dòng vừa bấm rời chỗ (đang lọc tim, hay chuyển nhóm ở Hợp ý): focus đi theo, không thì sang tim kế.
        if (el.isConnected || !root) return;
        const next = root.querySelector<HTMLElement>(`[data-tim="${id}"]`) ?? all()[at] ?? all().at(-1);
        (next ?? root.querySelector<HTMLElement>('.kp__dau, .hy__ten'))?.focus({ preventScroll: true });
      }}
    >
      <Icon name="thich" size={22} />
    </button>
  );
}
