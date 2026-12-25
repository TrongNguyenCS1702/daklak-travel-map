/**
 * Mọi thứ bảng lịch cần biết về một ngày, tính một lần: tóm tắt, cảnh báo, chỗ trống và gợi ý, quán gần,
 * thứ tự đỡ lái, giờ mặt trời lặn. Ghi chú không đổi kết quả nên đừng tính lại vì nó.
 */
import type { Place } from '../data/types';
import { daySummary, dayWarnings, sunsetOf, walkDay, type DaySummary, type DayWarning, type PlanContext } from './daySummary';
import { placeAt, type DayNumber, type Plan, type SlotKey } from './itinerary';
import { servesMeal } from './meals';
import { reorderDay, type Reorder } from './optimize';
import { ideasForSlot, mealsNear, type FillIdea } from './suggest';
import type { TimelineEntry } from './timeline';

/** Trống từ chừng này phút mới gợi ý. */
export const GAP_MIN = 45;
const NEAR_LIMIT = 3;

export interface Gap { slot: SlotKey; freeMin: number; ideas: FillIdea[] }
export interface DayView {
  summary: DaySummary;
  warnings: DayWarning[];
  times: Map<string, TimelineEntry>;
  gaps: Map<SlotKey, Gap>;
  /** Khối gợi ý mở sẵn: buổi trưa chưa có chỗ ăn, không thì buổi sáng hay chiều còn trống hẳn. */
  defaultGap: SlotKey | null;
  /** Buổi trưa chưa có chỗ ăn. */
  hungry: SlotKey | null;
  /** Quán gần chỗ đang đứng trước bữa trưa, chưa có trong lịch. */
  near: { placeId: string; driveMin: number; from?: Place }[];
  reorder: Reorder | null;
  /** Chỗ thay được cho điểm đang gặp giờ đóng cửa, hay điểm nên bỏ của buổi quá giờ. */
  swaps: Map<string, FillIdea[]>;
  /** Chỉ có khi chiều hoặc tối còn ở ngoài trời. */
  sunsetMin: number | null;
}

const OUTDOOR: Place['category'][] = ['thien-nhien', 'buon-lang'];

export function dayView(plan: Plan, day: DayNumber, ctx: PlanContext): DayView {
  const byId = new Map(ctx.places.map((p) => [p.id, p]));
  const walk = walkDay(plan, day, ctx);
  const warnings = dayWarnings(plan, day, ctx);
  const times = new Map(walk.flatMap((w) => w.line.map((t) => [t.id, t] as const)));

  const noon = walk.find((w) => w.key.endsWith('-trua'));
  // Việc tự thêm ở buổi trưa coi như đã tính chuyện ăn.
  const fed = !!noon?.line.some((t) => {
    const place = byId.get(t.id);
    return !place || servesMeal(place, 'trua');
  });
  const hungry = noon && !fed ? noon.key : null;

  const gaps = new Map<SlotKey, Gap>();
  for (const { key, load } of walk) {
    const freeMin = load.capacityMin - load.usedMin;
    if (freeMin < GAP_MIN || (key === noon?.key && fed)) continue;
    gaps.set(key, { slot: key, freeMin, ideas: ideasForSlot(plan, key, ctx) });
  }
  // Khoảng trống lẻ chỉ là một dòng: bảng ngắn lại.
  const blank = walk.find((w) => /-(sang|chieu)$/.test(w.key) && !w.line.length && gaps.get(w.key)?.ideas.length);
  const defaultGap = hungry && gaps.has(hungry) ? hungry : (blank?.key ?? null);

  // Chỗ đứng ngay trước bữa trưa, để biết chặng tới quán có đi thuyền không.
  const from = walk
    .filter((w) => w.key.endsWith('-sang'))
    .flatMap((w) => w.line.flatMap((t) => byId.get(t.id) ?? []))
    .pop();
  const near = hungry
    ? mealsNear(plan, hungry, ctx, ctx.places.length)
        .filter((m) => placeAt(plan, m.placeId) === null)
        .slice(0, NEAR_LIMIT)
        .map((m) => ({ ...m, ...(from && { from }) }))
    : [];

  const swaps = new Map<string, FillIdea[]>();
  for (const w of warnings) {
    const id = w.kind === 'dong-cua' ? w.placeId : w.kind === 'qua-gio' && !w.minor ? w.dropId : undefined;
    if (id && (w.kind === 'dong-cua' || w.kind === 'qua-gio') && !swaps.get(id)?.length) {
      swaps.set(id, ideasForSlot(plan, w.slot, ctx, { sameAs: id }));
    }
  }

  const outdoor = walk
    .filter((w) => w.key.endsWith('-chieu') || w.key.endsWith('-toi'))
    .flatMap((w) => w.line)
    .map((t) => byId.get(t.id))
    .find((p) => p && OUTDOOR.includes(p.category));

  return {
    summary: daySummary(plan, day, ctx),
    warnings,
    times,
    gaps,
    defaultGap,
    hungry,
    near,
    reorder: reorderDay(plan, day, ctx),
    swaps,
    sunsetMin: outdoor ? sunsetOf(plan, day, outdoor.lngLat) : null,
  };
}
