/** Câu báo ở chân màn, kèm "Hoàn tác". Đếm 8 giây, dừng đếm khi rê vào hay focus. Ctrl+Z cũng hoàn tác. */
import { useEffect, useRef, useState } from 'react';
import { focusSoon } from '../../lib/focusSoon';
import type { SessionMessage } from '../../lib/usePlanSession';
import './toast.css';

const SHOW_MS = 8000;
/** Ở đây Ctrl+Z là của ô chữ, hoặc đang có hộp thoại mở. */
const TYPING = 'input, textarea, select, [contenteditable], [role="dialog"]';

export interface UndoToastProps {
  message: SessionMessage | null;
  onUndo: () => void;
  onClose: () => void;
}

export default function UndoToast({ message, onUndo, onClose }: UndoToastProps) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const left = useRef({ key: 0, ms: SHOW_MS });
  /** Chỗ đang đứng trước khi vào câu báo. */
  const from = useRef<HTMLElement | null>(null);
  const undo = useRef(onUndo);
  undo.current = onUndo;
  const key = message?.key;
  const paused = hover || focus;

  // Nút bị gỡ thì không có sự kiện blur: câu mới bắt đầu lại từ đầu.
  useEffect(() => {
    setFocus(false);
    if (key === undefined) setHover(false);
  }, [key]);

  useEffect(() => {
    if (key === undefined || paused) return;
    if (left.current.key !== key) left.current = { key, ms: SHOW_MS };
    const since = Date.now();
    const timer = setTimeout(onClose, left.current.ms);
    return () => {
      clearTimeout(timer);
      left.current.ms -= Date.now() - since;
    };
  }, [key, paused, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'z' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      if ((e.target as Element).closest?.(TYPING)) return;
      e.preventDefault();
      undo.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div
      className={`hoantac${message ? '' : ' hoantac--an'}`}
      data-testid="toast"
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={(e) => {
        setFocus(true);
        const before = e.relatedTarget as HTMLElement | null;
        if (before && !e.currentTarget.contains(before)) from.current = before;
      }}
      onBlur={() => setFocus(false)}
    >
      <div role="status">{message && <p key={message.key}>{message.text}</p>}</div>
      {message?.undo && (
        <button
          type="button"
          onClick={() => {
            onUndo();
            // Nút này biến mất: về chỗ cũ, không còn thì tên màn đang xem.
            focusSoon([from.current, '.plan__dau h2', '.ct__lui', '.kp__dau', '.khu__ten'], { preventScroll: true });
          }}
        >
          Hoàn tác
        </button>
      )}
    </div>
  );
}
