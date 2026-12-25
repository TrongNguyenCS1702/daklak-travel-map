/** Đồng hồ của màn Hôm nay. Giờ và ngày lấy theo máy, như phần còn lại của app (`tripDate`). */
import { useCallback, useEffect, useState } from 'react';
import type { Place } from '../../data/types';
import type { Plan } from '../../lib/itinerary';
import { readTodayRaw } from '../../lib/storage';
import { todayNow } from '../../lib/today';
import { toISO } from '../../lib/tripDate';

export type Clock = () => Date;
export const systemClock: Clock = () => new Date();

export const nowParts = (d: Date) => ({ date: toISO(d), min: d.getHours() * 60 + d.getMinutes() });

/** Ngày đang đi của chuyến (sau nửa đêm có thể là hôm trước); ngoài chuyến thì null. */
export function tripToday(plan: Plan, places: Place[], drive: (a: string, b: string) => number, now: Date) {
  const { state } = todayNow(plan, nowParts(now), readTodayRaw(), { places, drive });
  return state.phase === 'dang-di' ? state.day : null;
}

const TICK_MS = 30_000;
const BACK = ['visibilitychange', 'focus', 'pageshow'] as const;

/** Giờ hiện tại, tính lại mỗi 30 giây và mỗi lần quay lại trang. */
export function useNow(clock: Clock): [Date, () => void] {
  const [now, setNow] = useState(clock);
  // Luôn là đối tượng mới: vừa ghi nhật ký thì phải vẽ lại dù đồng hồ chưa nhích.
  const refresh = useCallback(() => setNow(new Date(clock().getTime())), [clock]);
  useEffect(() => {
    const timer = setInterval(refresh, TICK_MS);
    BACK.forEach((e) => window.addEventListener(e, refresh));
    return () => {
      clearInterval(timer);
      BACK.forEach((e) => window.removeEventListener(e, refresh));
    };
  }, [refresh]);
  return [now, refresh];
}
