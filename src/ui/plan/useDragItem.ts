/** Kéo một mục bằng tay nắm, chuột hay ngón tay như nhau (Pointer Events). */
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { activeSlotKeys, placeAt, type Plan, type SlotKey } from '../../lib/itinerary';
import type { Where } from '../explore/planText';

/** Đi quá chừng này mới là kéo, để bấm vẫn là bấm. */
const SLOP = 8;
/** Cách mép khung cuộn chừng này thì tự cuộn. */
const EDGE = 48;
/** Càng sát mép cuộn càng nhanh, tối đa chừng này px mỗi khung hình. */
const STEP = 10;

export interface DropTarget { slot: Where; index: number }
export interface DragState { id: string; x: number; y: number; target: DropTarget | null }

export function findTarget(plan: Plan, x: number, y: number, id: string): DropTarget | null {
  // Chỉ xét thứ nằm trên cùng: thả lên thông báo hay thanh tab không được rơi xuống buổi bị che bên dưới.
  const zone = document.elementsFromPoint?.(x, y)[0]?.closest<HTMLElement>('[data-drop], [data-drop-day]');
  if (!zone) return null;
  const day = zone.dataset.dropDay;
  if (day) {
    // Thả lên dải ngày: sang cùng buổi của ngày đó, xếp cuối.
    const at = placeAt(plan, id);
    const same = `${day}-${at && at !== 'unscheduled' ? at.slice(2) : 'sang'}` as SlotKey;
    const slot = activeSlotKeys(plan.days).includes(same) ? same : (`${day}-sang` as SlotKey);
    return { slot, index: (plan.slots[slot] ?? []).filter((x) => x !== id).length };
  }
  const others = [...zone.querySelectorAll<HTMLElement>('[data-item]')].filter((c) => c.dataset.item !== id);
  const index = others.filter((c) => {
    const r = c.getBoundingClientRect();
    return y > r.top + r.height / 2;
  }).length;
  return { slot: zone.dataset.drop as Where, index };
}

export function useDragItem(
  plan: RefObject<Plan>,
  scroller: RefObject<HTMLElement | null>,
  onDrop: (id: string, target: DropTarget) => void,
  /** Thả ra ngoài mọi buổi. */
  onMiss?: () => void,
) {
  const [press, setPress] = useState<{ id: string; x: number; y: number; pointer: number } | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragged = useRef(false);
  /** Đang có ngón tay giữ một tay nắm: ngón thứ hai không giành được. */
  const busy = useRef(false);
  const drop = useRef(onDrop);
  drop.current = onDrop;
  const miss = useRef(onMiss);
  miss.current = onMiss;

  const startDrag = useCallback((e: ReactPointerEvent, id: string) => {
    if (busy.current) return;
    dragged.current = false;
    if (e.button > 0) return;
    busy.current = true;
    setPress({ id, x: e.clientX, y: e.clientY, pointer: e.pointerId });
  }, []);

  useEffect(() => {
    if (!press) return;
    const { id } = press;
    let at: { x: number; y: number } | null = null;
    let frame = 0;
    const show = () => at && setDrag({ id, ...at, target: findTarget(plan.current!, at.x, at.y, id) });
    const stop = () => {
      busy.current = false;
      at = null;
      setPress(null);
      setDrag(null);
    };
    const scroll = () => {
      const box = scroller.current;
      if (at && box) {
        const r = box.getBoundingClientRect();
        const up = r.top + EDGE - at.y;
        const down = at.y - (r.bottom - EDGE);
        const speed = (depth: number) => Math.ceil((Math.min(depth, EDGE) / EDGE) * STEP);
        const by = up > 0 ? -speed(up) : down > 0 ? speed(down) : 0;
        const before = box.scrollTop;
        if (by) box.scrollTop += by;
        if (box.scrollTop !== before) show();
      }
      frame = requestAnimationFrame(scroll);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== press.pointer) return;
      if (!at && Math.hypot(e.clientX - press.x, e.clientY - press.y) < SLOP) return;
      if (!at) frame = requestAnimationFrame(scroll);
      dragged.current = true;
      at = { x: e.clientX, y: e.clientY };
      show();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== press.pointer) return;
      const moved = !!at;
      const target = moved ? findTarget(plan.current!, e.clientX, e.clientY, id) : null;
      stop();
      if (target) drop.current(id, target);
      else if (moved) miss.current?.();
    };
    const cancel = (e: PointerEvent) => e.pointerId === press.pointer && stop();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && stop();
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key);
    return () => {
      busy.current = false;
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key);
    };
  }, [press, plan, scroller]);

  const wasDragged = useCallback(() => {
    const was = dragged.current;
    dragged.current = false;
    return was;
  }, []);

  return { drag, startDrag, wasDragged };
}
