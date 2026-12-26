/**
 * Sắp lại thứ tự trong từng buổi của một ngày cho đỡ lái.
 *
 * Đường cả ngày là một vòng bmt → các điểm → bmt; thứ tự trong một buổi chỉ ảnh hưởng buổi khác qua
 * điểm đầu và điểm cuối của nó. Nên làm theo hai bước, công việc có chặn trên:
 *  1. Mỗi buổi (tối đa 7 mục, 5040 hoán vị) chỉ giữ vài thứ tự ngắn nhất cho mỗi cặp (đầu, cuối).
 *  2. Ghép các buổi bằng quy hoạch động, mỗi điểm cuối giữ tối đa KEEP phương án dở dang.
 * Sau đó thử các phương án trọn ngày từ ngắn nhất, lấy cái đầu tiên không sinh cảnh báo mới
 * (đóng cửa, quá giờ, trễ tour, lỡ hoàng hôn, còn ở ngoài khi trời tối) và không kéo điểm ngắm hoàng hôn
 * lên sớm hơn. Thứ tự đang có luôn nằm trong danh sách ứng viên.
 *
 * Đây là tìm kiếm gần đúng: mỗi bước chỉ giữ số ít phương án ngắn nhất, nên có thể bỏ sót một thứ tự
 * hợp lệ và trả về null hoặc phương án chưa ngắn nhất. Phương án trả về thì luôn được kiểm trọn ngày.
 */
import { addsProblem, dayHealth, dayKeys, weekdayOf, type Health, type PlanContext } from './daySummary';
import { dayEnds, DEFAULT_DAY_START, isCustom, type DayNumber, type Plan, type SlotKey } from './itinerary';
import { openAt, openDuring } from './openHours';

export interface Reorder { plan: Plan; savedMin: number }

const MIN_SAVED = 10;
const MAX_ITEMS = 7;
const PER_ENDS = 3;
const KEEP = 24;

interface Order { list: string[]; first: string; last: string; inner: number }
/** Một phương án dở dang: trỏ ngược về các buổi trước để khỏi chép mảng. */
interface Draft { prev: Draft | null; list: string[]; last: string; drive: number }

/** Gọi `visit` với từng hoán vị; mảng truyền vào được dùng lại. */
function permute<T>(items: T[], visit: (order: T[]) => void, at = 0): void {
  if (at >= items.length - 1) return visit(items);
  for (let i = at; i < items.length; i++) {
    [items[at], items[i]] = [items[i], items[at]];
    permute(items, visit, at + 1);
    [items[at], items[i]] = [items[i], items[at]];
  }
}

/**
 * Buổi sáng mở đầu ngày nên giờ tới từng điểm biết được ngay: bỏ sớm thứ tự làm trễ tour hay tới lúc đóng
 * cửa, kẻo vài phương án ngắn mà sai chiếm hết chỗ giữ lại.
 */
function morningCheck(plan: Plan, day: DayNumber, list: string[], ctx: PlanContext, before: Health) {
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  const weekday = weekdayOf(plan, day);
  const start = plan.dayStart?.[day] ?? DEFAULT_DAY_START;
  return (stops: string[]): boolean => {
    let clock = start;
    let from = dayEnds(plan, day, ctx.places).from;
    let next = 0;
    for (const item of list) {
      if (isCustom(plan, item)) {
        clock += plan.custom[item].durationMin;
        continue;
      }
      const id = stops[next++];
      const place = byId.get(id);
      clock += ctx.drive(from, id);
      from = id;
      if (!place) continue;
      if (place.startsAt) {
        const [h, m] = place.startsAt.split(':').map(Number);
        if (clock - (h * 60 + m) > (before.late.get(id) ?? 0)) return false;
        clock = Math.max(clock, h * 60 + m);
      }
      if (!before.closed.has(id) && openDuring(place, weekday, clock, clock + place.durationMin) === false) return false;
      clock += place.durationMin;
    }
    return true;
  };
}

/** Các thứ tự đáng thử của một buổi; mục riêng đứng yên chỗ cũ. */
function orders(plan: Plan, list: string[], drive: PlanContext['drive'], allowed?: (stops: string[]) => boolean): Order[] {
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
    if (allowed && !allowed(moved.map((i) => stops[i]))) return;
    kept.push({ moved: [...moved], inner });
    kept.sort((a, b) => a.inner - b.inner);
    if (kept.length > PER_ENDS) kept.pop();
  });
  return [current, ...[...byEnds.values()].flat().map((k) => build(k.moved, k.inner))];
}

/** Điểm ngắm hoàng hôn không được chen lên trước (trừ khi đang lỡ mặt trời lặn). */
function pullsSunsetEarlier(plan: Plan, next: Plan, keys: SlotKey[], ctx: PlanContext, before: Health): boolean {
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  const minutes = (id: string) => byId.get(id)?.durationMin ?? (isCustom(plan, id) ? plan.custom[id].durationMin : 0);
  const ahead = (list: string[], id: string) => list.slice(0, list.indexOf(id)).reduce((s, x) => s + minutes(x), 0);
  return keys.some((k) =>
    plan.slots[k]!.some((id) => {
      const place = byId.get(id);
      const sunset = place?.goodFor?.includes('hoang-hon') && (place.bestSlot === 'chieu' || place.bestSlot === 'toi');
      return sunset && !before.missedSunset.has(id) && ahead(next.slots[k]!, id) < ahead(plan.slots[k]!, id);
    }),
  );
}

/** Đề nghị thứ tự đỡ lái. Nơi nghỉ cả ngày hôm đó không tính vào và không bị đổi chỗ. */
export function reorderDay(plan: Plan, day: DayNumber, ctx: PlanContext): Reorder | null {
  const weekday = weekdayOf(plan, day);
  const resting = new Set(
    ctx.places.filter((p) => {
      const at = weekday === null ? null : openAt(p, weekday, 720);
      return at?.state === 'dong' && at.closedAllDay;
    }).map((p) => p.id),
  );
  const keys = dayKeys(plan, day);
  if (!keys.some((k) => plan.slots[k]?.some((id) => resting.has(id)))) return shortest(plan, day, ctx);

  const without = { ...plan, slots: { ...plan.slots } };
  for (const k of keys) without.slots[k] = plan.slots[k]?.filter((id) => !resting.has(id));
  const found = shortest(without, day, ctx);
  if (!found) return null;
  const slots = { ...found.plan.slots };
  for (const k of keys) {
    const list = [...(slots[k] ?? [])];
    plan.slots[k]?.forEach((id, i) => resting.has(id) && list.splice(i, 0, id));
    slots[k] = list;
  }
  const next = { ...plan, slots };
  const before = dayHealth(plan, day, ctx);
  const after = dayHealth(next, day, ctx);
  const savedMin = before.drive - after.drive;
  return savedMin >= MIN_SAVED && !addsProblem(before, after) ? { plan: next, savedMin } : null;
}

function shortest(plan: Plan, day: DayNumber, ctx: PlanContext): Reorder | null {
  const keys: SlotKey[] = dayKeys(plan, day).filter((k) => plan.slots[k]?.some((id) => !isCustom(plan, id)));
  if (!keys.length) return null;

  const before = dayHealth(plan, day, ctx);
  const ends = dayEnds(plan, day, ctx.places);
  let drafts: Draft[] = [{ prev: null, list: [], last: ends.from, drive: 0 }];
  for (const key of keys) {
    const allowed = key.endsWith('-sang') ? morningCheck(plan, day, plan.slots[key]!, ctx, before) : undefined;
    const options = orders(plan, plan.slots[key]!, ctx.drive, allowed);
    const firsts = [...new Set(options.map((o) => o.first))];
    const byLast = new Map<string, Draft[]>();
    for (const p of drafts) {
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
    drafts = [...byLast.values()].flat();
  }

  const ranked = drafts
    .map((p) => ({ p, drive: p.drive + ctx.drive(p.last, ends.to) }))
    .sort((a, b) => a.drive - b.drive);
  for (const { p, drive } of ranked) {
    if (before.drive - drive < MIN_SAVED) return null;
    const slots = { ...plan.slots };
    for (let i = keys.length - 1, node = p; i >= 0; i--, node = node.prev!) slots[keys[i]] = node.list;
    const next: Plan = { ...plan, slots };
    // Đổi thứ tự không được đổi chỗ ngủ: sáng mai đi từ đó.
    if (dayEnds(next, day, ctx.places).to !== ends.to) continue;
    const after = dayHealth(next, day, ctx);
    const savedMin = before.drive - after.drive;
    if (savedMin >= MIN_SAVED && !addsProblem(before, after) && !pullsSunsetEarlier(plan, next, keys, ctx, before)) return { plan: next, savedMin };
  }
  return null;
}
