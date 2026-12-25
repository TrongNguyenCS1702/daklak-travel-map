/** Phần lưu trên máy của khu Chuẩn bị, kèm một lần hoàn tác sau khi xoá. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { defOf, RIDES, type BudgetRow, type Ride } from '../../lib/budget';
import { cut, loadPrep, MAX_ITEMS, MAX_NAME, MAX_ROWS, MAX_TEXT, PREP_KEY, savePrep, type ListKey, type PrepState } from '../../lib/prep';

/** `focus`: bộ chọn của phần tử nhận focus sau khi hoàn tác. */
export interface Undo { key: number; message: string; focus: string; restore: (s: PrepState) => PrepState }

const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const insert = <T,>(list: T[], index: number, value: T) => [...list.slice(0, index), value, ...list.slice(index)];

export function usePrep() {
  const [state, setState] = useState(loadPrep);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [notSaved, setNotSaved] = useState(false);
  const latest = useRef(state);
  const undoCount = useRef(0);

  const update = useCallback((change: (s: PrepState) => PrepState) => {
    // Đọc lại bản mới nhất: tab khác có thể vừa lưu.
    latest.current = change(loadPrep());
    setNotSaved(!savePrep(latest.current));
    setState(latest.current);
  }, []);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== PREP_KEY) return;
      latest.current = loadPrep();
      setState(latest.current);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const offerUndo = (message: string, focus: string, restore: Undo['restore']) =>
    setUndo({ key: ++undoCount.current, message, focus, restore });

  return {
    state,
    notSaved,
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
      if (!clean || loadPrep().items.length >= MAX_ITEMS) return false;
      update((s) => ({ ...s, items: [...s.items, { id: newId('m'), list, text: clean }] }));
      return true;
    },
    renameItem: (id: string, text: string) => {
      const clean = cut(text.trim(), MAX_TEXT);
      if (clean) update((s) => ({ ...s, items: s.items.map((x) => (x.id === id ? { ...x, text: clean } : x)) }));
    },
    removeItem: (id: string) => {
      const now = loadPrep();
      const index = now.items.findIndex((x) => x.id === id);
      const item = now.items[index];
      if (!item) return;
      const ticked = now.done.includes(id);
      update((s) => ({ ...s, items: s.items.filter((x) => x.id !== id), done: s.done.filter((x) => x !== id) }));
      offerUndo(`Đã xoá "${item.text}".`, `[data-id="${id}"] input[type="checkbox"]`, (s) => ({
        ...s,
        items: insert(s.items, index, item),
        done: ticked ? [...s.done, id] : s.done,
      }));
    },
    addRow: (row: Omit<BudgetRow, 'id'>) => {
      if (loadPrep().rows.length >= MAX_ROWS) return;
      update((s) => ({ ...s, rows: [...s.rows, { id: newId('r'), ...row }] }));
    },
    /** Trả lời "Đi bằng gì?": bỏ khoản xe cũ chưa sửa gì, thêm khoản thuê mới. */
    setRide: (ride: Ride, newRow?: Omit<BudgetRow, 'id'>) =>
      update((s) => {
        const rideIds = RIDES.flatMap((r) => r.goiY ?? []);
        // Khác bất kỳ giá trị mặc định nào thì là khoản của người dùng, giữ lại.
        const untouched = (r: BudgetRow) => {
          if (!r.goiY || !rideIds.includes(r.goiY) || r.goiY === newRow?.goiY) return false;
          const def = defOf(r.goiY)!;
          return r.name === def.name && r.per === def.per && r.amount === null && r.times === undefined;
        };
        const rows = s.rows.filter((r) => !untouched(r));
        const add = newRow && !rows.some((r) => r.goiY === newRow.goiY) && rows.length < MAX_ROWS;
        return { ...s, xe: ride, rows: add ? [...rows, { id: newId('r'), ...newRow }] : rows };
      }),
    /** `fromPlan`: khoản tự điền đang được sửa lần đầu, từ đây thành khoản đã lưu. */
    editRow: (id: string, patch: Partial<Pick<BudgetRow, 'name' | 'amount' | 'per' | 'times' | 'donVi'>>, fromPlan?: BudgetRow) =>
      update((s) => ({
        ...s,
        rows: (fromPlan && !s.rows.some((r) => r.id === id) ? [...s.rows, fromPlan] : s.rows).map((r) => {
          if (r.id !== id) return r;
          const next = { ...r, ...patch, ...(patch.name !== undefined && { name: cut(patch.name, MAX_NAME) }) };
          if (patch.amount !== undefined) delete next.auto; // đã gõ tay
          return next;
        }),
      })),
    /** `fromPlan`: khoản tự điền chưa lưu. Đã xoá thì không tự thêm lại. */
    removeRow: (id: string, fromPlan?: BudgetRow) => {
      const { rows, bo } = loadPrep();
      const index = rows.findIndex((x) => x.id === id);
      const row = rows[index] ?? fromPlan;
      if (!row) return;
      const mark = row.goiY && !bo?.includes(row.goiY) ? row.goiY : undefined;
      update((s) => ({ ...s, rows: s.rows.filter((x) => x.id !== id), ...(mark && { bo: [...(s.bo ?? []), mark] }) }));
      offerUndo(`Đã xoá khoản${row.name ? ` "${row.name}"` : ''}.`, `[data-id="${id}"] .cbi-xoa`, (s) => {
        const back = { ...s, rows: index < 0 ? s.rows : insert(s.rows, index, row) };
        if (mark) back.bo = s.bo?.filter((x) => x !== mark);
        if (!back.bo?.length) delete back.bo;
        return back;
      });
    },
  };
}
