import { upgradePlan, type Plan } from './itinerary';
import { samePlan } from './planLink';

export const STORAGE_KEY = 'dl-plan-v3';
/**
 * Khoá của bản trước: chỉ đọc khi chưa có khoá mới, không bao giờ xoá hay ghi. Tab cũ còn mở (hay trang cũ
 * service worker đưa ra lúc sóng yếu) vẫn ghi vào đây và bỏ mất những gì nó không biết.
 */
export const V2_KEY = 'dl-plan-v2';
/** Khoá cũ nhất: chỉ đọc, không bao giờ xoá hay ghi đè. */
export const LEGACY_KEY = 'dl-plan-v1';
/** Chỗ cất nguyên văn lịch đã lưu mà không đọc được; bản khác nhau thì thêm `-2`, `-3`… */
export const DAMAGED_KEY = 'dl-plan-v2-hong';

export interface StoredPlan {
  plan: Plan | null;
  /** Có lịch đã lưu nhưng không đọc được. */
  damaged: boolean;
}

function parse(raw: string | null, knownIds: Set<string>): Plan | null {
  try {
    return raw ? upgradePlan(JSON.parse(raw), knownIds) : null;
  } catch {
    return null;
  }
}

/** Bản cũ lưu lịch trống ngay lần mở đầu: trống trơn thì coi như chưa có lịch. */
const isBlank = (plan: Plan): boolean =>
  !plan.unscheduled.length && !Object.values(plan.slots).some((ids) => ids.length) && !Object.keys(plan.notes).length;

/** Cất bản hỏng vào chỗ trống đầu tiên; trả về false nếu không cất được. */
function keepCopy(raw: string): boolean {
  try {
    for (let n = 1; ; n++) {
      const key = n === 1 ? DAMAGED_KEY : `${DAMAGED_KEY}-${n}`;
      const kept = window.localStorage.getItem(key);
      if (kept === raw) return true;
      if (kept !== null) continue;
      window.localStorage.setItem(key, raw);
      return true;
    }
  } catch {
    return false;
  }
}

/** Đọc lịch đã lưu: v3, rồi v2, rồi v1. Bản hỏng thì cất lại rồi thử bản cũ hơn. */
export function readStorage(knownIds: Set<string>): StoredPlan {
  try {
    let damaged = false;
    for (const key of [STORAGE_KEY, V2_KEY]) {
      const raw = window.localStorage.getItem(key);
      const plan = parse(raw, knownIds);
      if (plan) return { plan, damaged };
      if (raw === null) continue;
      keepCopy(raw);
      damaged = true;
    }
    const legacy = window.localStorage.getItem(LEGACY_KEY);
    const old = parse(legacy, knownIds);
    return { plan: old && !isBlank(old) ? old : null, damaged: damaged || (legacy !== null && !old) };
  } catch {
    return { plan: null, damaged: false };
  }
}

export const loadStoredPlan = (knownIds: Set<string>): Plan | null => readStorage(knownIds).plan;

/** Gỡ lịch đã lưu, chỉ khi nó đúng là `plan` (không đụng lịch của tab khác). */
export function forgetPlan(plan: Plan): void {
  try {
    // Đọc lại nhận mọi id: đây là so nội dung, không phải lọc.
    const stored = parse(window.localStorage.getItem(STORAGE_KEY), { has: () => true } as unknown as Set<string>);
    if (stored && samePlan(stored, plan)) window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage bị chặn: không có gì để gỡ */
  }
}

/** Trả về false nếu máy không cho lưu. */
export function storePlan(plan: Plan): boolean {
  try {
    const old = window.localStorage.getItem(STORAGE_KEY);
    // Không ghi đè lên bản hỏng khi chưa cất được nó.
    if (old !== null && !parse(old, new Set()) && !keepCopy(old)) return false;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
    return true;
  } catch {
    return false; // chế độ riêng tư hoặc đầy bộ nhớ
  }
}

/** Nhật ký màn Hôm nay; đọc bằng `todayNow`. */
export const TODAY_KEY = 'dl-hom-nay-v1';
/** Bản chưa lưu được (chế độ riêng tư, đầy bộ nhớ): giữ cho lần mở này. */
let unsavedToday: string | null = null;

export function readTodayRaw(): string | null {
  if (unsavedToday !== null) return unsavedToday;
  try {
    return window.localStorage.getItem(TODAY_KEY);
  } catch {
    return null;
  }
}

export function storeToday(log: object): void {
  const raw = JSON.stringify(log);
  try {
    window.localStorage.setItem(TODAY_KEY, raw);
    unsavedToday = null;
  } catch {
    unsavedToday = raw;
  }
}
