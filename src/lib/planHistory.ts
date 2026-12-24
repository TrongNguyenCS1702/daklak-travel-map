import { useCallback, useState } from 'react';
import type { Plan } from './itinerary';
import { samePlan } from './planLink';

const MAX_STEPS = 20;

interface History {
  plan: Plan;
  /** Lịch trước mỗi thay đổi, mới nhất ở cuối, kèm tên thay đổi đó. */
  past: { plan: Plan; label: string; key?: string }[];
}

export function usePlanHistory(initial: Plan) {
  const [{ plan, past }, setState] = useState<History>(() => ({ plan: initial, past: [] }));

  /** Các thay đổi liền nhau cùng `key` (gõ một ghi chú) gộp thành một bước hoàn tác. */
  const commit = useCallback((next: Plan, label: string, key?: string) => {
    setState((s) => {
      if (samePlan(s.plan, next)) return s;
      if (key && s.past[s.past.length - 1]?.key === key) return { ...s, plan: next };
      return { plan: next, past: [...s.past, { plan: s.plan, label, key }].slice(-MAX_STEPS) };
    });
  }, []);

  const undo = useCallback(() => {
    setState((s) => {
      const last = s.past[s.past.length - 1];
      return last ? { plan: last.plan, past: s.past.slice(0, -1) } : s;
    });
  }, []);

  /** Đổi lịch mà không thêm bước hoàn tác. */
  const replace = useCallback((next: Plan) => setState((s) => ({ ...s, plan: next })), []);

  /** Bắt đầu lại từ một lịch khác: các bước cũ không còn hoàn tác được. */
  const reset = useCallback((next: Plan) => setState({ plan: next, past: [] }), []);

  const undoLabel: string | null = past[past.length - 1]?.label ?? null;
  return { plan, commit, undo, undoLabel, replace, reset };
}
