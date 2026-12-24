import { activeSlotKeys, DEFAULT_DAY_START, emptyPlan, isCustom, type Plan } from './itinerary';
import { decodePlan, encodePlan } from './shareCodec';

export interface OpenedPlan {
  /** Lịch của người dùng (hoặc lịch từ link khi máy chưa có gì để mất). */
  own: Plan;
  /** Lịch trong link, khác lịch đang lưu: chỉ xem, chờ người dùng chọn. */
  incoming: Plan | null;
  linkError: boolean;
  /** Link đã xử lý xong, bỏ `#p=` khỏi địa chỉ. */
  dropHash: boolean;
}

/** Có gì người dùng tự làm ra mà thay lịch sẽ mất. */
const hasContent = (plan: Plan) =>
  plan.unscheduled.length > 0 ||
  Object.values(plan.slots).some((l) => l?.length) ||
  Object.keys(plan.notes).length > 0 ||
  plan.startDate !== undefined ||
  plan.people !== undefined ||
  plan.dayStart !== undefined;

/** Những gì người dùng nhìn thấy; mã nội bộ của mục riêng không tính. */
function fingerprint(plan: Plan): string {
  const view = (id: string) => {
    if (!isCustom(plan, id)) return id;
    const { title, durationMin } = plan.custom[id];
    return [title, durationMin, plan.notes[id] ?? ''];
  };
  const placeNotes = Object.entries(plan.notes)
    .filter(([id]) => !isCustom(plan, id))
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify([
    plan.days,
    activeSlotKeys(3).map((k) => (plan.slots[k] ?? []).map(view)),
    plan.unscheduled.map(view),
    placeNotes,
    plan.startDate ?? null,
    plan.people ?? null,
    ([1, 2, 3] as const).map((d) => plan.dayStart?.[d] ?? DEFAULT_DAY_START),
  ]);
}

export const samePlan = (a: Plan, b: Plan): boolean => fingerprint(a) === fingerprint(b);

/** Quyết định mở lịch nào từ hash của địa chỉ và lịch đã lưu, không bao giờ tự ghi đè lịch khác. */
export function openPlan(hash: string, stored: Plan | null, known: Set<string>): OpenedPlan {
  const current = { own: stored ?? emptyPlan(2), incoming: null, linkError: false, dropHash: false };
  if (!hash.startsWith('#p=')) return current;
  const shared = decodePlan(hash.slice(3), known);
  if (!shared) return { ...current, linkError: true, dropHash: true };
  if (stored && hasContent(stored) && !samePlan(stored, shared)) return { ...current, incoming: shared };
  return { ...current, own: shared, dropHash: true };
}

/** Link gửi cho người khác; `base` là địa chỉ trang, không kèm hash. */
export const shareLink = (base: string, plan: Plan): string => `${base}#p=${encodePlan(plan)}`;
