/**
 * Lịch đang xem: lịch của máy, lịch gợi ý đang xem thử (lần đầu, chưa lưu), hoặc lịch từ link `#p=`
 * chờ người dùng chọn. Mọi thay đổi đều đi qua `change`, nên chỉ cần một chỗ chặn.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_PLANS } from './defaultPlans';
import { emptyPlan, upgradePlan, type DayLength, type Plan } from './itinerary';
import { openPlan, samePlan } from './planLink';
import { usePlanHistory } from './planHistory';
import { forgetPlan, loadStoredPlan, readStorage, storePlan, STORAGE_KEY } from './storage';

export const READ_ONLY_TEXT = 'Đây là lịch được gửi cho bạn. Chọn Dùng lịch này để sửa.';
const TRIAL_DAYS: DayLength = 2.5;
const OTHER_TAB_TEXT = 'Lịch vừa được lưu ở tab khác. Đang mở lịch đó.';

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
    const trial = !stored.plan && !link.incoming && !(link.dropHash && !link.linkError);
    const first = link.incoming ?? (trial ? suggestionFor(TRIAL_DAYS) : link.own);
    return { ...link, trial, first, damaged: stored.damaged, hasOwn: stored.plan !== null };
  });
  const { plan, commit, undo, undoLabel, undoesTrial, reset } = usePlanHistory(opened.first);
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

  /** Lấy lịch tab khác vừa lưu làm lịch đang xem; các bước cũ không được ghi đè lên nó. */
  const adopt = useCallback(
    (stored: Plan) => {
      reset(stored);
      setTrial(false);
      say(OTHER_TAB_TEXT, false);
    },
    [reset, say],
  );

  const latest = useRef({ plan, viewingShared, trial });
  latest.current = { plan, viewingShared, trial };
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      // Đang xem lịch được gửi thì lúc chọn mới đọc lại.
      if (e.key !== STORAGE_KEY || latest.current.viewingShared) return;
      const stored = loadStoredPlan(knownIds);
      if (stored && (latest.current.trial || !samePlan(stored, latest.current.plan))) adopt(stored);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [knownIds, adopt]);

  /** Trước khi rời xem thử: có lịch mới được lưu thì mở nó, không ghi đè. */
  const savedMeanwhile = (): boolean => {
    const stored = loadStoredPlan(knownIds);
    if (stored) adopt(stored);
    return !!stored;
  };

  /**
   * `key`: thay đổi gõ dần (ghi chú), không báo ở chân màn. `trialText`: câu báo riêng nếu thay đổi
   * này cũng là lúc nhận lịch gợi ý.
   */
  const change = (next: Plan, label: string, key?: string, trialText?: string): boolean => {
    if (viewingShared) {
      say(READ_ONLY_TEXT, false);
      return false;
    }
    if (samePlan(plan, next)) return false;
    if (trial && savedMeanwhile()) return false;
    commit(next, label, key, trial);
    // Sửa lúc đang xem thử là đã nhận lịch đó.
    if (trial) {
      setTrial(false);
      say(trialText ?? (key ? 'Đã dùng lịch gợi ý.' : `Đã dùng lịch gợi ý. ${label}`), !key);
    } else if (key) setMessage(null);
    else say(label, true);
    return true;
  };

  const chooseShared = (use: boolean) => {
    // Đọc lại: lịch của mình có thể đã đổi ở tab khác kể từ lúc mở link.
    const saved = loadStoredPlan(knownIds);
    setViewingShared(false);
    // Máy chưa có lịch nào: nhận thì lưu lịch được gửi, không thì xem thử lịch gợi ý.
    if (!saved) {
      reset(use ? plan : suggestionFor(TRIAL_DAYS));
      setTrial(!use);
      if (use) say('Đang dùng lịch được gửi.', false);
      else setMessage(null);
      return;
    }
    reset(saved);
    // Lịch cũ của mình nằm ngay dưới một bước hoàn tác.
    if (use && !samePlan(saved, plan)) {
      commit(plan, 'Đang dùng lịch được gửi.');
      say('Đang dùng lịch được gửi.', true);
    } else setMessage(null);
  };

  return {
    plan,
    change,
    undo: () => {
      if (undoLabel === null) return;
      if (undoesTrial) {
        forgetPlan(plan);
        setTrial(true);
      }
      undo();
      say('Đã hoàn tác.', false);
    },
    undoLabel,
    message,
    /** Câu báo cho việc không đổi gì. */
    notify: useCallback((text: string) => say(text, false), [say]),
    clearMessage: useCallback(() => setMessage(null), []),
    trial,
    accept: () => {
      if (savedMeanwhile()) return;
      setTrial(false);
      say('Đã dùng lịch gợi ý.', false);
    },
    startEmpty: () => {
      if (savedMeanwhile()) return;
      setTrial(false);
      commit(emptyPlan(plan.days), 'Đã bắt đầu lịch trống.', undefined, true);
      say('Đã bắt đầu lịch trống.', true);
    },
    /** Đổi độ dài khi đang xem thử chỉ là xem lịch gợi ý khác. */
    previewDays: (days: DayLength) => {
      if (trial) reset(suggestionFor(days));
    },
    viewingShared,
    /** Máy có sẵn lịch của mình lúc mở link. */
    hasOwnPlan: opened.hasOwn,
    chooseShared,
    linkError,
    dismissLinkError: () => setLinkError(false),
    damaged,
    dismissDamaged: () => setDamaged(false),
    /** Link đã xử lý xong ngay khi mở: cần bỏ `#p=` khỏi địa chỉ. */
    linkResolved: opened.dropHash,
  };
}
