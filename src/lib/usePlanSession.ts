/**
 * Lịch đang xem: lịch của máy, lịch gợi ý đang xem thử (lần đầu, chưa lưu), hoặc lịch từ link `#p=`
 * chờ người dùng chọn. Mọi thay đổi đều đi qua `change`, nên chỉ cần một chỗ chặn.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_PLANS } from './defaultPlans';
import { emptyPlan, upgradePlan, type DayLength, type Plan } from './itinerary';
import { openPlan, samePlan } from './planLink';
import { usePlanHistory } from './planHistory';
import { readStorage, storePlan } from './storage';

export const READ_ONLY_TEXT = 'Đây là lịch được gửi cho bạn. Chọn Dùng lịch này để sửa.';
const TRIAL_DAYS: DayLength = 2.5;

/** Câu báo ở chân màn; `undo` là có nút "Hoàn tác". */
export interface SessionMessage {
  key: number;
  text: string;
  undo: boolean;
}

export function usePlanSession(knownIds: Set<string>, suggested: Record<DayLength, Plan> = DEFAULT_PLANS) {
  const suggestionFor = useCallback(
    (days: DayLength) => upgradePlan(suggested[days], knownIds) ?? emptyPlan(days),
    [suggested, knownIds],
  );
  const [opened] = useState(() => {
    const stored = readStorage(knownIds);
    const link = openPlan(window.location.hash, stored.plan, knownIds);
    // Máy chưa có lịch và cũng không mở link đọc được: cho xem thử lịch gợi ý.
    const trial = !stored.plan && !(link.dropHash && !link.linkError);
    const first = link.incoming ?? (trial ? suggestionFor(TRIAL_DAYS) : link.own);
    return { ...link, trial, first, damaged: stored.damaged };
  });
  const { plan, commit, undo, undoLabel, reset } = usePlanHistory(opened.first);
  // Đang xem lịch được gửi tới hoặc xem thử: chưa lưu gì cho đến khi người dùng chọn.
  const [viewingShared, setViewingShared] = useState(opened.incoming !== null);
  const [trial, setTrial] = useState(opened.trial);
  const [linkError, setLinkError] = useState(opened.linkError);
  const [damaged, setDamaged] = useState(opened.damaged);
  const [message, setMessage] = useState<SessionMessage | null>(null);
  const count = useRef(0);
  const say = useCallback((text: string, canUndo: boolean) => {
    setMessage({ key: ++count.current, text, undo: canUndo });
  }, []);

  useEffect(() => {
    if (!viewingShared && !trial) storePlan(plan);
  }, [plan, viewingShared, trial]);

  /** `key`: thay đổi gõ dần (ghi chú), không báo ở chân màn. */
  const change = (next: Plan, label: string, key?: string): boolean => {
    if (viewingShared) {
      say(READ_ONLY_TEXT, false);
      return false;
    }
    if (samePlan(plan, next)) return false;
    commit(next, label, key);
    // Sửa lúc đang xem thử là đã nhận lịch đó.
    if (trial) {
      setTrial(false);
      say(key ? 'Đã dùng lịch gợi ý.' : `Đã dùng lịch gợi ý. ${label}`, !key);
    } else if (key) setMessage(null);
    else say(label, true);
    return true;
  };

  const chooseShared = (use: boolean) => {
    reset(opened.own);
    // Lịch cũ của mình nằm ngay dưới một bước hoàn tác.
    if (use) {
      commit(plan, 'Đang dùng lịch được gửi.');
      say('Đang dùng lịch được gửi.', true);
    } else setMessage(null);
    setViewingShared(false);
  };

  return {
    plan,
    change,
    undo: () => {
      if (undoLabel === null) return;
      undo();
      say('Đã hoàn tác.', false);
    },
    undoLabel,
    message,
    clearMessage: useCallback(() => setMessage(null), []),
    trial,
    accept: () => {
      setTrial(false);
      say('Đã dùng lịch gợi ý.', false);
    },
    startEmpty: () => {
      setTrial(false);
      commit(emptyPlan(plan.days), 'Đã bắt đầu lịch trống.');
      say('Đã bắt đầu lịch trống.', true);
    },
    /** Đổi độ dài khi đang xem thử chỉ là xem lịch gợi ý khác. */
    previewDays: (days: DayLength) => {
      if (trial) reset(suggestionFor(days));
    },
    viewingShared,
    chooseShared,
    linkError,
    dismissLinkError: () => setLinkError(false),
    damaged,
    dismissDamaged: () => setDamaged(false),
    /** Link đã xử lý xong ngay khi mở: cần bỏ `#p=` khỏi địa chỉ. */
    linkResolved: opened.dropHash,
  };
}
