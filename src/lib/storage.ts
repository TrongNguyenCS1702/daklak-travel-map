import type { DayLength, Plan, SlotKey } from './itinerary';

export const STORAGE_KEY = 'dl-plan-v1';
const SLOT_RE = /^[123]-(sang|chieu|toi)$/;

/** Đọc lịch đã lưu; mọi lỗi (JSON hỏng, sai phiên bản, storage bị chặn) đều trả về null. */
export function loadStoredPlan(knownIds?: Set<string>): Plan | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || o.v !== 1) return null;
    if (o.days !== 2 && o.days !== 2.5 && o.days !== 3) return null;
    if (!o.slots || typeof o.slots !== 'object' || !Array.isArray(o.unscheduled)) return null;
    const keep = (l: unknown): string[] =>
      Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string' && (!knownIds || knownIds.has(x))) : [];
    const slots: Partial<Record<SlotKey, string[]>> = {};
    for (const k of Object.keys(o.slots)) if (SLOT_RE.test(k)) slots[k as SlotKey] = keep(o.slots[k]);
    return { v: 1, days: o.days as DayLength, slots, unscheduled: keep(o.unscheduled) };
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
