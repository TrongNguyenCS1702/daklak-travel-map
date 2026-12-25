/** Ghi nhật ký hôm nay và giữ đường lui cho lần đánh dấu vừa rồi. */
import { useState } from 'react';
import { storeToday } from '../../lib/storage';
import type { TodayLog } from '../../lib/today';
import type { Going } from './wording';

/** Tải lại trang (máy tắt tab khi đang xem Google Maps) thì còn mời hoàn tác trong chừng này phút. */
const UNDO_MIN = 30;

export function useTodayLog(log: TodayLog, view: Going, clockMin: () => number, refresh: () => void) {
  const [last, setLast] = useState<{ id: string; before: TodayLog } | null>(null);
  const save = (next: TodayLog) => {
    if (next === log) return;
    const id = next.done.find((x) => !log.done.includes(x));
    if (id) setLast({ id, before: log });
    storeToday(next);
    refresh();
  };

  // Điểm vừa đánh dấu xong, để mời hoàn tác.
  let undoable: { id: string; undo: () => void } | null = null;
  const id = log.done[log.done.length - 1];
  if (last && last.before.date === log.date && log.done.includes(last.id)) {
    undoable = { id: last.id, undo: () => save(last.before) };
  } else if (id && log.leftAt !== undefined) {
    const since = (view.nowMin - log.leftAt) % 1440;
    const stop = view.stops.find((s) => s.id === id);
    if (stop && since >= 0 && since < UNDO_MIN) {
      // Không còn bản trước: coi như đang ở đúng điểm đó.
      const done = log.done.slice(0, -1);
      undoable = { id, undo: () => save({ date: log.date, done, leftAt: clockMin() - stop.driveMin }) };
    }
  }
  return { save, undoable };
}
