/**
 * Kéo tấm: tay nắm luôn kéo được; thân tấm kéo được khi chưa ở mức cao (dùng Pointer Events),
 * còn ở mức cao thì chỉ khi đã cuộn tới đỉnh rồi kéo xuống (dùng Touch Events để chặn cuộn).
 */
import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { snapLevel, type Heights, type Level } from './sheetLevels';

/** Đi quá chừng này mới tính là kéo, để bấm vẫn là bấm. */
const SLOP = 6;
/** Những thứ tự xử lý cử chỉ của mình. */
const OWN_GESTURE = 'input, select, textarea, .icard__grip, [data-nodrag]';

interface Gesture {
  x: number;
  y: number;
  t: number;
  lastY: number;
  lastT: number;
  velocity: number;
  height: number;
  moving: boolean;
}

export function useSheetDrag(
  body: RefObject<HTMLElement | null>,
  enabled: boolean,
  level: Level,
  heights: Heights,
  onLevelChange: (level: Level) => void,
) {
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  const gesture = useRef<Gesture | null>(null);
  /** Vừa kéo xong: cú click đi kèm không được tính. */
  const dragged = useRef(false);
  const live = useRef({ level, heights, onLevelChange });
  live.current = { level, heights, onLevelChange };

  const api = useRef({
    start(x: number, y: number, t: number) {
      const height = live.current.heights[live.current.level];
      gesture.current = { x, y, t, lastY: y, lastT: t, velocity: 0, height, moving: false };
      dragged.current = false;
    },
    /** Trả về true khi cử chỉ này đã là kéo tấm. */
    move(x: number, y: number, t: number): boolean {
      const g = gesture.current;
      if (!g) return false;
      if (!g.moving) {
        const dx = Math.abs(x - g.x);
        const dy = Math.abs(y - g.y);
        if (dy < SLOP && dx < SLOP) return false;
        if (dx > dy) {
          gesture.current = null; // vuốt ngang: để dải thẻ lo
          return false;
        }
        g.moving = true;
        dragged.current = true;
      }
      if (t > g.lastT) g.velocity = (g.lastY - y) / (t - g.lastT);
      g.lastY = y;
      g.lastT = t;
      const { thap, cao } = live.current.heights;
      setDragHeight(Math.max(thap, Math.min(cao, g.height + g.y - y)));
      return true;
    },
    end(t: number) {
      const g = gesture.current;
      gesture.current = null;
      if (!g?.moving) return;
      const { level: from, heights: h, onLevelChange: change } = live.current;
      // Dừng tay một lúc rồi mới nhả thì không còn là vuốt nhanh.
      const velocity = t - g.lastT > 100 ? 0 : g.velocity;
      const to = snapLevel(g.height + g.y - g.lastY, velocity, from, h);
      setDragHeight(null);
      if (to !== from) change(to);
    },
    cancel() {
      gesture.current = null;
      setDragHeight(null);
    },
  }).current;

  // Mức cao: kéo xuống từ đỉnh nội dung thì hạ tấm.
  useEffect(() => {
    const el = body.current;
    if (!el || !enabled || level !== 'cao') return;
    const scrolled = (target: EventTarget | null) => {
      for (let n = target as Element | null; n && n !== el; n = n.parentElement) if (n.scrollTop > 0) return true;
      return el.scrollTop > 0;
    };
    let armed: { x: number; y: number } | null = null;
    const start = (e: TouchEvent) => {
      const p = e.touches[0];
      const target = e.target as Element;
      armed = e.touches.length === 1 && !scrolled(target) && !target.closest(OWN_GESTURE) ? { x: p.clientX, y: p.clientY } : null;
      if (armed) api.start(p.clientX, p.clientY, e.timeStamp);
    };
    const move = (e: TouchEvent) => {
      const p = e.touches[0];
      if (!armed || p.clientY < armed.y) {
        armed = null;
        return api.cancel();
      }
      // Chặn cuộn nảy ngay từ đầu cử chỉ kéo xuống, nếu không trình duyệt sẽ giành mất.
      if (p.clientY - armed.y > Math.abs(p.clientX - armed.x) && e.cancelable) e.preventDefault();
      api.move(p.clientX, p.clientY, e.timeStamp);
    };
    const end = (e: TouchEvent) => {
      if (armed) api.end(e.timeStamp);
      armed = null;
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
    };
  }, [api, body, enabled, level]);

  const handlers = (fromBody: boolean) =>
    enabled
      ? {
          onPointerDown: (e: PointerEvent) => {
            // Kéo bằng tay không sinh click: cờ của lần kéo trước không được nuốt lần bấm này.
            dragged.current = false;
            if (e.button > 0) return;
            if (fromBody && (live.current.level === 'cao' || (e.target as Element).closest(OWN_GESTURE))) return;
            api.start(e.clientX, e.clientY, e.timeStamp);
          },
          onPointerMove: (e: PointerEvent) => {
            // Chuột đã nhả ở ngoài (trước khi kịp giữ con trỏ) thì bỏ cử chỉ.
            if (gesture.current && !(e.buttons & 1)) return api.cancel();
            if (api.move(e.clientX, e.clientY, e.timeStamp)) e.currentTarget.setPointerCapture?.(e.pointerId);
          },
          onPointerUp: (e: PointerEvent) => api.end(e.timeStamp),
          onPointerCancel: api.cancel,
          onClickCapture: (e: { preventDefault(): void; stopPropagation(): void }) => {
            if (!dragged.current) return;
            dragged.current = false;
            e.preventDefault();
            e.stopPropagation();
          },
        }
      : {};

  return { dragHeight, handleProps: handlers(false), bodyProps: handlers(true) };
}
