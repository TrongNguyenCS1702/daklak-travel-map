/** Đang mở hay đóng, tính từ giờ mở cửa máy đọc được. Phút tính từ 0h, quá 1440 là sang hôm sau. */
import type { Place } from '../data/types';

export type OpenState =
  | { state: 'mo'; until: number }
  | { state: 'dong'; opensAt?: number; closedAllDay: boolean }
  | { state: 'khong-ro' };

type Hours = NonNullable<Place['open']>;

const DAY = 1440;
const WEEK = [0, 1, 2, 3, 4, 5, 6];

const clockMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Các khoảng bắt đầu trong một ngày; qua nửa đêm thì giờ đóng lớn hơn 1440. */
function spans(open: Hours, weekday: number): [number, number][] {
  return open
    .filter((o) => !o.days || o.days.includes(weekday % 7))
    .map((o): [number, number] => {
      const from = clockMin(o.from);
      const to = clockMin(o.to);
      return [from, to <= from ? to + DAY : to];
    });
}

function onDay(open: Hours, weekday: number, min: number): OpenState {
  const today = spans(open, weekday);
  const shifted = (list: [number, number][], by: number) => list.map(([a, b]): [number, number] => [a + by, b + by]);
  // Đêm hôm trước còn mở lấn sang, và ngày mai để nối khoảng liền nhau.
  const around = [...shifted(spans(open, weekday + 6), -DAY), ...today, ...shifted(spans(open, weekday + 1), DAY)].sort(
    (a, b) => a[0] - b[0],
  );
  let until: number | null = null;
  for (const [from, to] of around) {
    if (until === null) {
      if (from <= min && min < to) until = to;
    } else if (from <= until) until = Math.max(until, to);
  }
  if (until !== null) return { state: 'mo', until };
  const later = today.map(([from]) => from).filter((from) => from > min);
  return { state: 'dong', ...(later.length && { opensAt: Math.min(...later) }), closedAllDay: today.length === 0 };
}

/** `weekday` 0 là Chủ nhật; null (chưa chọn ngày đi) thì chỉ kết luận khi mọi ngày như nhau. */
export function openAt(place: Pick<Place, 'open'>, weekday: number | null, min: number): OpenState {
  const { open } = place;
  if (!open?.length) return { state: 'khong-ro' };
  const passed = Math.floor(min / DAY);
  const at = (day: number): OpenState => {
    const r = onDay(open, day + passed, min - passed * DAY);
    if (r.state === 'mo') return { state: 'mo', until: r.until + passed * DAY };
    return r.state === 'dong' && r.opensAt !== undefined ? { ...r, opensAt: r.opensAt + passed * DAY } : r;
  };
  if (weekday !== null) return at(weekday);
  const all = WEEK.map(at);
  return all.every((r) => JSON.stringify(r) === JSON.stringify(all[0])) ? all[0] : { state: 'khong-ro' };
}

/** Mở suốt từ `from` tới `to`; null khi không rõ. */
export function openDuring(place: Pick<Place, 'open'>, weekday: number | null, from: number, to: number): boolean | null {
  if (!place.open?.length) return null;
  const all = (weekday === null ? WEEK : [weekday]).map((day) => {
    const r = openAt(place, day, from);
    return r.state === 'mo' && to <= r.until;
  });
  return all.every((x) => x === all[0]) ? all[0] : null;
}

/** Giờ đóng cửa gần nhất đã qua trong ngày (hoặc đêm hôm trước lấn sang); không có thì undefined. */
export function closedSince(place: Pick<Place, 'open'>, weekday: number, min: number): number | undefined {
  const passed = Math.floor(min / DAY);
  const day = weekday + passed;
  const now = min - passed * DAY;
  const ends = [...spans(place.open ?? [], day + 6).map(([, to]) => to - DAY), ...spans(place.open ?? [], day).map(([, to]) => to)]
    .filter((to) => to > 0 && to <= now);
  return ends.length ? Math.max(...ends) + passed * DAY : undefined;
}
