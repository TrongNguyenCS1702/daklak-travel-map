/** Câu báo ở chân màn, kèm "Hoàn tác". Đếm 8 giây, dừng đếm khi rê vào hay focus. Ctrl+Z cũng hoàn tác. */
import { useEffect, useRef, useState } from 'react';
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
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
    >
      <div role="status">{message && <p key={message.key}>{message.text}</p>}</div>
      {message?.undo && (
        <button type="button" onClick={onUndo}>
          Hoàn tác
        </button>
      )}
    </div>
  );
}
