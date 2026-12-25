/**
 * Sắp lại thứ tự trong từng buổi của một ngày cho đỡ lái.
 *
 * Đường cả ngày là một vòng bmt → các điểm → bmt; thứ tự trong một buổi chỉ ảnh hưởng buổi khác qua
 * điểm đầu và điểm cuối của nó. Nên làm theo hai bước, công việc có chặn trên:
 *  1. Mỗi buổi (tối đa 7 mục, 5040 hoán vị) chỉ giữ vài thứ tự ngắn nhất cho mỗi cặp (đầu, cuối).
 *  2. Ghép các buổi bằng quy hoạch động, mỗi điểm cuối giữ tối đa KEEP phương án dở dang.
 * Sau đó thử các phương án trọn ngày từ ngắn nhất, lấy cái đầu tiên không sinh cảnh báo mới
 * (đóng cửa, quá giờ, trễ tour, lỡ hoàng hôn). Thứ tự đang có luôn nằm trong danh sách ứng viên.
 */
import { BMT_ORIGIN } from '../data/types';
import { addsProblem, dayHealth, dayKeys, type PlanContext } from './daySummary';
import { isCustom, type DayNumber, type Plan, type SlotKey } from './itinerary';

export interface Reorder { plan: Plan; savedMin: number }

const MIN_SAVED = 10;
const MAX_ITEMS = 7;
const PER_ENDS = 3;
const KEEP = 24;

interface Order { list: string[]; first: string; last: string; inner: number }
/** Một phương án dở dang: trỏ ngược về các buổi trước để khỏi chép mảng. */
interface Partial { prev: Partial | null; list: string[]; last: string; drive: number }

/** Gọi `visit` với từng hoán vị; mảng truyền vào được dùng lại. */
function permute<T>(items: T[], visit: (order: T[]) => void, at = 0): void {
  if (at >= items.length - 1) return visit(items);
  for (let i = at; i < items.length; i++) {
    [items[at], items[i]] = [items[i], items[at]];
    permute(items, visit, at + 1);
    [items[at], items[i]] = [items[i], items[at]];
  }
}

/** Các thứ tự đáng thử của một buổi; mục riêng đứng yên chỗ cũ. */
function orders(plan: Plan, list: string[], drive: PlanContext['drive']): Order[] {
  const stops = list.filter((id) => !isCustom(plan, id));
  const n = stops.length;
  const minutes = stops.map((a) => stops.map((b) => drive(a, b)));
  const build = (moved: number[], inner: number): Order => {
    let next = 0;
    return {
      list: list.map((id) => (isCustom(plan, id) ? id : stops[moved[next++]])),
      first: stops[moved[0]],
      last: stops[moved[n - 1]],
      inner,
    };
  };
  const length = (moved: number[]) => {
    let inner = 0;
    for (let i = 1; i < n; i++) inner += minutes[moved[i - 1]][moved[i]];
    return inner;
  };
  const same = stops.map((_, i) => i);
  const current = build(same, length(same));
  if (list.length > MAX_ITEMS || n < 2) return [current];
  const byEnds = new Map<number, { moved: number[]; inner: number }[]>();
  permute([...same], (moved) => {
    const inner = length(moved);
    const ends = moved[0] * n + moved[n - 1];
    let kept = byEnds.get(ends);
    if (!kept) byEnds.set(ends, (kept = []));
    if (kept.length === PER_ENDS && inner >= kept[PER_ENDS - 1].inner) return;
    kept.push({ moved: [...moved], inner });
    kept.sort((a, b) => a.inner - b.inner);
    if (kept.length > PER_ENDS) kept.pop();
  });
  return [current, ...[...byEnds.values()].flat().map((k) => build(k.moved, k.inner))];
}

export function reorderDay(plan: Plan, day: DayNumber, ctx: PlanContext): Reorder | null {
  const keys: SlotKey[] = dayKeys(plan, day).filter((k) => plan.slots[k]?.some((id) => !isCustom(plan, id)));
  if (!keys.length) return null;

  let partials: Partial[] = [{ prev: null, list: [], last: BMT_ORIGIN.id, drive: 0 }];
  for (const key of keys) {
    const options = orders(plan, plan.slots[key]!, ctx.drive);
    const firsts = [...new Set(options.map((o) => o.first))];
    const byLast = new Map<string, Partial[]>();
    for (const p of partials) {
      const legs = new Map(firsts.map((f) => [f, ctx.drive(p.last, f)]));
      for (const o of options) {
        const drive = p.drive + legs.get(o.first)! + o.inner;
        let bucket = byLast.get(o.last);
        if (!bucket) byLast.set(o.last, (bucket = []));
        if (bucket.length === KEEP && drive >= bucket[KEEP - 1].drive) continue;
        // Chèn sau các phương án bằng điểm: phương án giữ thứ tự cũ vào trước thì đứng trước.
        let at = bucket.length;
        while (at > 0 && bucket[at - 1].drive > drive) at--;
        bucket.splice(at, 0, { prev: p, list: o.list, last: o.last, drive });
        if (bucket.length > KEEP) bucket.pop();
      }
    }
    partials = [...byLast.values()].flat();
  }

  const before = dayHealth(plan, day, ctx);
  const ranked = partials
    .map((p) => ({ p, drive: p.drive + ctx.drive(p.last, BMT_ORIGIN.id) }))
    .sort((a, b) => a.drive - b.drive);
  for (const { p, drive } of ranked) {
    if (before.drive - drive < MIN_SAVED) return null;
    const slots = { ...plan.slots };
    for (let i = keys.length - 1, node = p; i >= 0; i--, node = node.prev!) slots[keys[i]] = node.list;
    const next: Plan = { ...plan, slots };
    const after = dayHealth(next, day, ctx);
    const savedMin = before.drive - after.drive;
    if (savedMin >= MIN_SAVED && !addsProblem(before, after)) return { plan: next, savedMin };
  }
  return null;
}
