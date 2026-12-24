import { upgradePlan, type Plan } from './itinerary';

export const STORAGE_KEY = 'dl-plan-v2';
/** Khoá cũ: chỉ đọc, không bao giờ xoá hay ghi đè. */
export const LEGACY_KEY = 'dl-plan-v1';

/** Đọc lịch đã lưu; mọi lỗi (JSON hỏng, sai phiên bản, storage bị chặn) đều trả về null. */
export function loadStoredPlan(knownIds: Set<string>): Plan | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_KEY);
    return raw ? upgradePlan(JSON.parse(raw), knownIds) : null;
  } catch {
    return null;
  }
}

export function storePlan(plan: Plan): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
  } catch {
    /* chế độ riêng tư hoặc đầy bộ nhớ: bỏ qua */
  }
}
