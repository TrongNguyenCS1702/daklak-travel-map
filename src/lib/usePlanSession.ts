/** Lịch đang xem: lịch của máy, hoặc lịch từ link `#p=` chờ người dùng chọn. */
import { useCallback, useEffect, useState } from 'react';
import { openPlan } from './planLink';
import { usePlanHistory } from './planHistory';
import type { Plan } from './itinerary';
import { loadStoredPlan, storePlan } from './storage';

export function usePlanSession(knownIds: Set<string>) {
  const [opened] = useState(() => openPlan(window.location.hash, loadStoredPlan(knownIds), knownIds));
  const { plan, commit, undo, undoLabel, reset } = usePlanHistory(opened.incoming ?? opened.own);
  // Đang xem lịch được gửi tới: chưa lưu gì cho đến khi người dùng chọn.
  const [viewingShared, setViewingShared] = useState(opened.incoming !== null);
  const [linkError, setLinkError] = useState(opened.linkError);

  useEffect(() => {
    if (!viewingShared) storePlan(plan);
  }, [plan, viewingShared]);

  const change = useCallback((next: Plan) => commit(next, 'Đổi lịch'), [commit]);
  const chooseShared = (use: boolean) => {
    if (!use) reset(opened.own);
    setViewingShared(false);
  };
  return {
    plan,
    change,
    undo,
    undoLabel,
    viewingShared,
    chooseShared,
    linkError,
    dismissLinkError: () => setLinkError(false),
    /** Link đã xử lý xong ngay khi mở: cần bỏ `#p=` khỏi địa chỉ. */
    linkResolved: opened.dropHash,
  };
}
