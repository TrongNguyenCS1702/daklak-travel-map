/** "Đã xoá … Hoàn tác": hiện 8 giây, ngừng đếm khi đang focus hoặc rê chuột. */
import { useEffect, useState } from 'react';
import type { Undo } from './usePrep';

interface Props { undo: Undo | null; onUndo: () => void; onDismiss: () => void }

export default function UndoBar({ undo, onUndo, onDismiss }: Props) {
  const [held, setHeld] = useState(false);
  useEffect(() => setHeld(false), [undo?.key]);
  useEffect(() => {
    if (!undo || held) return;
    const timer = setTimeout(onDismiss, 8000);
    return () => clearTimeout(timer);
  }, [undo?.key, held, onDismiss]);

  return (
    <div className="cbi-hoan-tac" role="status">
      {undo && (
        <div
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
        >
          <p>{undo.message}</p>
          <button type="button" onClick={onUndo}>
            Hoàn tác
          </button>
        </div>
      )}
    </div>
  );
}
