/** Ô tròn đánh dấu. Vừa đổi nghĩa thì bỏ qua một nhịp: chạm đúp không nhận nhầm việc kế. */
import { useLayoutEffect, useRef } from 'react';
import Icon from '../Icon';

const SETTLE_MS = 600;

/** Đúng trong một nhịp sau khi nút đổi nhãn. */
export function useSettling(label: string | undefined) {
  const seen = useRef(label);
  const settling = useRef(false);
  useLayoutEffect(() => {
    if (seen.current === label) return;
    seen.current = label;
    settling.current = true;
    const timer = setTimeout(() => (settling.current = false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [label]);
  return settling;
}

export default function Circle({ label, onTap }: { label: string; onTap: () => void }) {
  const settling = useSettling(label);
  return (
    <button type="button" className="hn__tron" aria-label={label} onClick={() => !settling.current && onTap()}>
      <span>
        <Icon name="xong" size={20} />
      </span>
    </button>
  );
}
