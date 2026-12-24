import { useCallback, useState } from 'react';
import type { Plan } from './itinerary';
import { samePlan } from './planLink';

const MAX_STEPS = 20;

interface History {
  plan: Plan;
  /** Lịch trước mỗi thay đổi, mới nhất ở cuối, kèm tên thay đổi đó. */
  past: Step[];
}

export interface Step {
  plan: Plan;
  label: string;
  key?: string;
  /** Bước này là lúc nhận lịch gợi ý: hoàn tác là về lại xem thử. */
  fromTrial?: boolean;
}

export function usePlanHistory(initial: Plan) {
  const [{ plan, past }, setState] = useState<History>(() => ({ plan: initial, past: [] }));

  /** Các thay đổi liền nhau cùng `key` (gõ một ghi chú) gộp thành một bước hoàn tác. */
  const commit = useCallback((next: Plan, label: string, key?: string, fromTrial?: boolean) => {
    setState((s) => {
      if (samePlan(s.plan, next)) return s;
      const last = s.past[s.past.length - 1];
      if (key && last?.key === key) {
        // Gõ rồi xoá hết trong cùng một lần: bước đó không còn gì để hoàn tác.
        const nothing = samePlan(last.plan, next) && !last.fromTrial;
        return { plan: next, past: nothing ? s.past.slice(0, -1) : s.past };
      }
      return { plan: next, past: [...s.past, { plan: s.plan, label, key, fromTrial }].slice(-MAX_STEPS) };
    });
  }, []);

  const undo = useCallback(() => {
    setState((s) => {
      const last = s.past[s.past.length - 1];
      if (!last) return s;
      const past = s.past.slice(0, -1);
      // Bước lộ ra sau khi hoàn tác đã khép: chữ gõ tiếp không gộp vào nó.
      const top = past[past.length - 1];
      if (top?.key) past[past.length - 1] = { ...top, key: undefined };
      return { plan: last.plan, past };
    });
  }, []);

  /** Đổi lịch mà không thêm bước hoàn tác. */
  const replace = useCallback((next: Plan) => setState((s) => ({ ...s, plan: next })), []);

  /** Bắt đầu lại từ một lịch khác: các bước cũ không còn hoàn tác được. */
  const reset = useCallback((next: Plan) => setState({ plan: next, past: [] }), []);

  const last = past[past.length - 1];
  const undoLabel: string | null = last?.label ?? null;
  return { plan, commit, undo, undoLabel, undoesTrial: !!last?.fromTrial, replace, reset };
}
