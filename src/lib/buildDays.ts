/** Hướng đi của từng ngày khi xếp lịch: mỗi ngày tối đa một hướng xa thành phố, nửa ngày cuối ở quanh phố. */
import type { Cluster, Place } from '../data/types';
import type { DayLength, DayNumber } from './itinerary';

export interface DayPlan { day: DayNumber; half: boolean; /** Các cụm xa được đi trong ngày; rỗng là ngày ở phố. */ far: Cluster[] }

export const isTown = (p: Place) => p.cluster === 'trung-tam' || p.cluster === 'ven-bmt';

/** Một hướng xa đáng đi khi có ít nhất một điểm nên đi hoặc hai điểm khác. */
const WORTH_GOING = 30;
const FAR: Cluster[] = ['tay-bac-buon-don', 'ho-lak', 'nam-serepok'];
/** Hai cụm cùng một phía, đi vòng được trong một ngày. */
const LOOP: Cluster[] = ['ho-lak', 'nam-serepok'];

export function chooseDays(x: {
  length: DayLength;
  /** Số điểm phố đủ để dành riêng một ngày. */
  townQuota: number;
  /** Điểm chơi hợp sở thích. */
  sights: Place[];
  must: Place[];
  /** Những chỗ đáng đi nhất hợp sở thích, hay nhất đứng đầu: hướng của chúng được chọn trước. */
  core: Place[];
  value: (p: Place) => number;
  liked: (p: Place) => boolean;
  fromTown: (id: string) => number;
}): DayPlan[] {
  const fullDays = x.length === 3 ? 3 : 2;
  // Trừ nửa ngày cuối đã ở quanh phố, giữ một ngày cho thành phố nếu phố đủ điểm cho một ngày.
  let townDays = x.length !== 2.5 && x.sights.filter(isTown).length >= x.townQuota ? 1 : 0;
  const needed = [...FAR, 'xa' as const].filter((c) => x.must.some((p) => p.cluster === c));
  // Đáng đi như nhau thì chọn hướng gần hơn.
  const rest = FAR.filter((c) => !needed.includes(c))
    .map((c) => {
      const here = x.sights.filter((p) => p.cluster === c);
      const top = here.map(x.value).sort((a, b) => b - a).slice(0, 3);
      return { c, v: top.reduce((s, n) => s + n, 0), near: Math.min(...here.map((p) => x.fromTown(p.id))) };
    })
    .filter((r) => r.v >= WORTH_GOING)
    .sort((a, b) => b.v - a.v || a.near - b.near);

  let dirs: Cluster[][] = needed.map((c) => [c]);
  // Hướng có điểm thả tim đứng trước hướng của những chỗ đáng đi nhất.
  const hearted = rest.map((r) => r.c).filter((c) => x.sights.some((p) => p.cluster === c && x.liked(p)));
  const core = x.core.map((p) => p.cluster).filter((c) => FAR.includes(c));
  const wanted = [...new Set([...needed, ...hearted, ...core])];
  const looped = LOOP.every((c) => wanted.includes(c));
  // Thiếu ngày cho các hướng đáng đi: hai cụm cùng phía đi chung một ngày, vẫn thiếu thì bỏ ngày ở phố.
  const join = looped && wanted.length > fullDays - townDays;
  if (wanted.length - (join ? 1 : 0) > fullDays - townDays && core.length) townDays = 0;
  const add = (c: Cluster) => {
    if (dirs.some((d) => d.includes(c))) return;
    dirs.push(join && LOOP.includes(c) ? [...LOOP] : [c]);
  };
  if (join) dirs = [];
  for (const c of wanted) add(c);
  dirs = dirs.slice(0, fullDays);
  for (const { c } of rest) if (dirs.length < fullDays - townDays) add(c);
  // Bên còn lại của vòng có điểm thả tim thì đi cả hai.
  for (const d of dirs) {
    const other = d.length === 1 && LOOP.includes(d[0]) ? LOOP.find((c) => c !== d[0])! : null;
    if (!other || dirs.some((list) => list.includes(other))) continue;
    if (x.sights.some((p) => p.cluster === other && x.liked(p))) d.push(other);
  }

  const days: DayPlan[] = Array.from({ length: fullDays }, (_, i) => ({ day: (i + 1) as DayNumber, half: false, far: dirs[i] ?? [] }));
  return x.length === 2.5 ? [...days, { day: 3, half: true, far: [] }] : days;
}
