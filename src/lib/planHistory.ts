import { useCallback, useState } from 'react';
import type { Plan } from './itinerary';
import { samePlan } from './planLink';

const MAX_STEPS = 20;

interface History {
  plan: Plan;
  /** Lịch trước mỗi thay đổi, mới nhất ở cuối, kèm tên thay đổi đó. */
  past: { plan: Plan; label: string }[];
}

export function usePlanHistory(initial: Plan) {
  const [{ plan, past }, setState] = useState<History>(() => ({ plan: initial, past: [] }));

  const commit = useCallback((next: Plan, label: string) => {
    setState((s) =>
      samePlan(s.plan, next)
        ? s
        : { plan: next, past: [...s.past, { plan: s.plan, label }].slice(-MAX_STEPS) },
    );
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
