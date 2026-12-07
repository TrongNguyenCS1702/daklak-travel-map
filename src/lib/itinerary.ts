import type { Place, Slot } from '../data/types';

export type DayLength = 2 | 2.5 | 3;
export type SlotKey = `${1 | 2 | 3}-${Slot}`;
export interface Plan {
  v: 1;
  days: DayLength;
  slots: Partial<Record<SlotKey, string[]>>;
  unscheduled: string[];
}

export const SLOT_CAPACITY: Record<Slot, number> = { sang: 240, chieu: 240, toi: 210 };

const DAY_SLOTS: Slot[] = ['sang', 'chieu', 'toi'];

export function activeSlotKeys(days: DayLength): SlotKey[] {
  const keys: SlotKey[] = [];
  const fullDays = days === 2 ? 2 : days === 2.5 ? 2 : 3;
  for (let d = 1; d <= fullDays; d++) {
    for (const s of DAY_SLOTS) keys.push(`${d as 1 | 2 | 3}-${s}`);
  }
  if (days === 2.5) keys.push('3-sang');
  return keys;
}

export function emptyPlan(days: DayLength): Plan {
  const slots: Partial<Record<SlotKey, string[]>> = {};
  for (const k of activeSlotKeys(days)) slots[k] = [];
  return { v: 1, days, slots, unscheduled: [] };
}

const slotOf = (key: SlotKey): Slot => key.split('-')[1] as Slot;
const dayOf = (key: SlotKey): number => Number(key.split('-')[0]);

function contains(plan: Plan, id: string): boolean {
  return plan.unscheduled.includes(id) || Object.values(plan.slots).some((l) => l?.includes(id));
}

function stripId(plan: Plan, id: string): Plan {
  const slots: Partial<Record<SlotKey, string[]>> = {};
  for (const [k, list] of Object.entries(plan.slots) as [SlotKey, string[]][]) {
    slots[k] = list.filter((x) => x !== id);
  }
  return { ...plan, slots, unscheduled: plan.unscheduled.filter((x) => x !== id) };
}

/**
 * Chọn buổi: bestSlot của ngày đầu tiên còn chỗ; 'bat-ky' → buổi đầu tiên còn chỗ; hết chỗ → chưa xếp.
 * Kiểm tra chỗ bằng tổng durationMin (cần `known` để biết thời lượng các điểm đã xếp).
 */
export function addToPlan(plan: Plan, place: Place, known: Place[] = []): Plan {
  if (contains(plan, place.id)) return plan;
  const dur = new Map(known.map((p) => [p.id, p.durationMin]));
  const hasRoom = (key: SlotKey): boolean => {
    const used = (plan.slots[key] ?? []).reduce((s, id) => s + (dur.get(id) ?? 0), 0);
    return used + place.durationMin <= SLOT_CAPACITY[slotOf(key)];
  };
  const active = activeSlotKeys(plan.days);
  const candidates =
    place.bestSlot === 'bat-ky' ? active : active.filter((k) => slotOf(k) === place.bestSlot);
  const target = candidates.find(hasRoom);
  if (!target) return { ...plan, unscheduled: [...plan.unscheduled, place.id] };
  return { ...plan, slots: { ...plan.slots, [target]: [...(plan.slots[target] ?? []), place.id] } };
}

export function removeFromPlan(plan: Plan, placeId: string): Plan {
  return stripId(plan, placeId);
}

export function movePlace(plan: Plan, placeId: string, to: SlotKey | 'unscheduled', index: number): Plan {
  const base = stripId(plan, placeId);
  const insert = (list: string[]) => {
    const i = Math.max(0, Math.min(index, list.length));
    return [...list.slice(0, i), placeId, ...list.slice(i)];
  };
  if (to === 'unscheduled') return { ...base, unscheduled: insert(base.unscheduled) };
  return { ...base, slots: { ...base.slots, [to]: insert(base.slots[to] ?? []) } };
}

export function setDays(plan: Plan, days: DayLength): Plan {
  const active = new Set(activeSlotKeys(days));
  const slots: Partial<Record<SlotKey, string[]>> = {};
  const overflow: string[] = [];
  for (const k of activeSlotKeys(3)) {
    const list = plan.slots[k] ?? [];
    if (active.has(k)) slots[k] = [...list];
    else overflow.push(...list);
  }
  return { v: 1, days, slots, unscheduled: [...plan.unscheduled, ...overflow] };
}

export interface Leg { from: string; to: string; minutes: number }
export interface SlotLoad { usedMin: number; capacityMin: number; overloaded: boolean; legs: Leg[] }

export function slotLoad(
  plan: Plan,
  key: SlotKey,
  places: Place[],
  drive: (a: string, b: string) => number,
): SlotLoad {
  const capacityMin = SLOT_CAPACITY[slotOf(key)];
  const ids = plan.slots[key] ?? [];
  if (ids.length === 0) return { usedMin: 0, capacityMin, overloaded: false, legs: [] };

  const dur = new Map(places.map((p) => [p.id, p.durationMin]));
  const day = dayOf(key);
  const active = activeSlotKeys(plan.days).filter((k) => dayOf(k) === day);
  const idx = active.indexOf(key);

  let start = 'bmt';
  for (let i = idx - 1; i >= 0; i--) {
    const prev = plan.slots[active[i]] ?? [];
    if (prev.length) {
      start = prev[prev.length - 1];
      break;
    }
  }

  const legs: Leg[] = [];
  let from = start;
  for (const id of ids) {
    legs.push({ from, to: id, minutes: drive(from, id) });
    from = id;
  }
  if (idx === active.length - 1) legs.push({ from, to: 'bmt', minutes: drive(from, 'bmt') });

  const usedMin =
    ids.reduce((s, id) => s + (dur.get(id) ?? 0), 0) + legs.reduce((s, l) => s + l.minutes, 0);
  return { usedMin, capacityMin, overloaded: usedMin > capacityMin, legs };
}
