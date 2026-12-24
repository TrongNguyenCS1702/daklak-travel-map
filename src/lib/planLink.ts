import { activeSlotKeys, emptyPlan, type Plan } from './itinerary';
import { decodePlan } from './shareCodec';

export interface OpenedPlan {
  /** Lịch của người dùng (hoặc lịch từ link khi máy chưa có gì để mất). */
  own: Plan;
  /** Lịch trong link, khác lịch đang lưu: chỉ xem, chờ người dùng chọn. */
  incoming: Plan | null;
  linkError: boolean;
  /** Link đã xử lý xong, bỏ `#p=` khỏi địa chỉ. */
  dropHash: boolean;
}

const hasPlaces = (plan: Plan) => plan.unscheduled.length > 0 || Object.values(plan.slots).some((l) => l?.length);

const fingerprint = (plan: Plan) =>
  JSON.stringify([plan.days, activeSlotKeys(3).map((k) => plan.slots[k] ?? []), plan.unscheduled]);

export const samePlan = (a: Plan, b: Plan): boolean => fingerprint(a) === fingerprint(b);

/** Quyết định mở lịch nào từ hash của địa chỉ và lịch đã lưu, không bao giờ tự ghi đè lịch khác. */
export function openPlan(hash: string, stored: Plan | null, known: Set<string>): OpenedPlan {
  const current = { own: stored ?? emptyPlan(2), incoming: null, linkError: false, dropHash: false };
  if (!hash.startsWith('#p=')) return current;
  const shared = decodePlan(hash.slice(3), known);
  if (!shared) return { ...current, linkError: true, dropHash: true };
  if (stored && hasPlaces(stored) && !samePlan(stored, shared)) return { ...current, incoming: shared };
  return { ...current, own: shared, dropHash: true };
}
