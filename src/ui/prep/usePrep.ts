/** Phần lưu trên máy của khu Chuẩn bị, kèm một lần hoàn tác sau khi xoá. */
import { useCallback, useRef, useState } from 'react';
import { SUGGESTIONS, type BudgetRow } from '../../lib/budget';
import { cut, loadPrep, MAX_ITEMS, MAX_NAME, MAX_ROWS, MAX_TEXT, savePrep, type ListKey, type PrepState } from '../../lib/prep';

/** `focus`: bộ chọn của phần tử nhận focus sau khi hoàn tác. */
export interface Undo { key: number; message: string; focus: string; restore: (s: PrepState) => PrepState }

const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const insert = <T,>(list: T[], index: number, value: T) => [...list.slice(0, index), value, ...list.slice(index)];

export function usePrep() {
  const [state, setState] = useState(loadPrep);
  const [undo, setUndo] = useState<Undo | null>(null);
  const latest = useRef(state);
  const undoCount = useRef(0);

  const update = useCallback((change: (s: PrepState) => PrepState) => {
    latest.current = change(latest.current);
    savePrep(latest.current);
    setState(latest.current);
  }, []);
  const offerUndo = (message: string, focus: string, restore: Undo['restore']) =>
    setUndo({ key: ++undoCount.current, message, focus, restore });

  return {
    state,
    undo,
    applyUndo: () => {
      if (undo) update(undo.restore);
      setUndo(null);
    },
    dismissUndo: useCallback(() => setUndo(null), []),
    toggle: (id: string) =>
      update((s) => ({ ...s, done: s.done.includes(id) ? s.done.filter((x) => x !== id) : [...s.done, id] })),
    addItem: (list: ListKey, text: string) => {
      const clean = cut(text.trim(), MAX_TEXT);
      if (!clean || latest.current.items.length >= MAX_ITEMS) return false;
      update((s) => ({ ...s, items: [...s.items, { id: newId('m'), list, text: clean }] }));
      return true;
    },
    renameItem: (id: string, text: string) => {
      const clean = cut(text.trim(), MAX_TEXT);
      if (clean) update((s) => ({ ...s, items: s.items.map((x) => (x.id === id ? { ...x, text: clean } : x)) }));
    },
    removeItem: (id: string) => {
      const index = latest.current.items.findIndex((x) => x.id === id);
      const item = latest.current.items[index];
      if (!item) return;
      const ticked = latest.current.done.includes(id);
      update((s) => ({ ...s, items: s.items.filter((x) => x.id !== id), done: s.done.filter((x) => x !== id) }));
      offerUndo(`Đã xoá "${item.text}".`, `[data-id="${id}"] input[type="checkbox"]`, (s) => ({
        ...s,
        items: insert(s.items, index, item),
        done: ticked ? [...s.done, id] : s.done,
      }));
    },
    addRow: (row: Omit<BudgetRow, 'id'>) => {
      if (latest.current.rows.length >= MAX_ROWS) return;
      update((s) => ({ ...s, rows: [...s.rows, { id: newId('r'), ...row }] }));
    },
    /** Thêm một loạt khoản theo lịch, hoàn tác bỏ cả loạt. */
    addPlanRows: (rows: Omit<BudgetRow, 'id'>[]) => {
      const added = rows.slice(0, MAX_ROWS - latest.current.rows.length).map((row) => ({ id: newId('r'), ...row }));
      if (!added.length) return;
      update((s) => ({ ...s, rows: [...s.rows, ...added] }));
      const ids = new Set(added.map((r) => r.id));
      offerUndo(`Đã thêm ${added.length} khoản theo lịch.`, '[data-them-lich]', (s) => ({ ...s, rows: s.rows.filter((r) => !ids.has(r.id)) }));
    },
    editRow: (id: string, patch: Partial<Pick<BudgetRow, 'name' | 'amount' | 'per' | 'times'>>) =>
      update((s) => ({
        ...s,
        rows: s.rows.map((r) => {
          if (r.id !== id) return r;
          const next = { ...r, ...patch, ...(patch.name !== undefined && { name: cut(patch.name, MAX_NAME) }) };
          if (patch.amount !== undefined) {
            delete next.auto; // đã gõ tay
            // Gõ vào ô đang trống: từ giờ là giá một ngày, một đêm.
            if (r.amount === null && SUGGESTIONS.find((d) => d.id === r.goiY)?.unit) next.donVi = true;
          }
          return next;
        }),
      })),
    removeRow: (id: string) => {
      const index = latest.current.rows.findIndex((x) => x.id === id);
      const row = latest.current.rows[index];
      if (!row) return;
      update((s) => ({ ...s, rows: s.rows.filter((x) => x.id !== id) }));
      offerUndo(`Đã xoá khoản${row.name ? ` "${row.name}"` : ''}.`, `[data-id="${id}"] .cbi-xoa`, (s) => ({ ...s, rows: insert(s.rows, index, row) }));
    },
  };
}
