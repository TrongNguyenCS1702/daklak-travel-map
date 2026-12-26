import { BMT_ORIGIN, SLOTS, type Place, type Slot } from '../data/types';
import { dayChain, type DayEnds } from './dayEnds';

export type DayLength = 2 | 2.5 | 3;
export type SlotKey = `${1 | 2 | 3}-${Slot}`;
export type CustomId = `c_${string}`;
/** Mục người dùng tự thêm (ăn trưa, trả phòng…): có thời lượng nhưng không có toạ độ. */
export interface CustomItem { title: string; durationMin: number }
export type DayNumber = 1 | 2 | 3;
export interface Plan {
  v: 2;
  days: DayLength;
  slots: Partial<Record<SlotKey, string[]>>;
  unscheduled: string[];
  custom: Record<CustomId, CustomItem>;
  notes: Record<string, string>; // khoá: id điểm hoặc CustomId
  startDate?: string; // YYYY-MM-DD
  people?: number; // 1..20
  /** Giờ rời chỗ nghỉ buổi sáng của từng ngày, phút từ 0h; không ghi là 7:30. */
  dayStart?: Partial<Record<DayNumber, number>>;
}

export const SLOT_CAPACITY: Record<Slot, number> = { sang: 240, trua: 150, chieu: 240, toi: 210 };

export const DEFAULT_DAY_START = 450;
const MIN_DAY_START = 300;
const MAX_DAY_START = 600;
const DAY_NUMBERS: DayNumber[] = [1, 2, 3];

export const MAX_CUSTOM = 30;
const MAX_TITLE = 80;
const MAX_NOTE = 300;
const MIN_DURATION = 5;
const MAX_DURATION = 720;
export const MAX_PEOPLE = 20;
const CUSTOM_ID = /^c_[\w-]{1,16}$/;

export function activeSlotKeys(days: DayLength): SlotKey[] {
  const keys: SlotKey[] = [];
  const fullDays = days === 2 ? 2 : days === 2.5 ? 2 : 3;
  for (let d = 1; d <= fullDays; d++) {
    for (const s of SLOTS) keys.push(`${d as 1 | 2 | 3}-${s}`);
  }
  if (days === 2.5) keys.push('3-sang', '3-trua');
  return keys;
}

export function emptyPlan(days: DayLength): Plan {
  const slots: Partial<Record<SlotKey, string[]>> = {};
  for (const k of activeSlotKeys(days)) slots[k] = [];
  return { v: 2, days, slots, unscheduled: [], custom: {}, notes: {} };
}

const slotOf = (key: SlotKey): Slot => key.split('-')[1] as Slot;
const dayOf = (key: SlotKey): number => Number(key.split('-')[0]);

export const isCustom = (plan: Plan, id: string): id is CustomId => Object.hasOwn(plan.custom, id);

/** Buổi đang chứa điểm, 'unscheduled' nếu chưa xếp, null nếu không có trong lịch. */
export function placeAt(plan: Plan, id: string): SlotKey | 'unscheduled' | null {
  const slot = (Object.keys(plan.slots) as SlotKey[]).find((k) => plan.slots[k]?.includes(id));
  return slot ?? (plan.unscheduled.includes(id) ? 'unscheduled' : null);
}

/** Cắt theo ký tự thật để không chẻ đôi emoji. */
const cut = (s: string, max: number): string => Array.from(s).slice(0, max).join('');
const cleanTitle = (title: string): string => cut(title.trim(), MAX_TITLE).trim();
const cleanDuration = (min: number): number =>
  Math.min(MAX_DURATION, Math.max(MIN_DURATION, Math.round(min)));

function stripId(plan: Plan, id: string): Plan {
  const slots: Partial<Record<SlotKey, string[]>> = {};
  for (const [k, list] of Object.entries(plan.slots) as [SlotKey, string[]][]) {
    slots[k] = list.filter((x) => x !== id);
  }
  return { ...plan, slots, unscheduled: plan.unscheduled.filter((x) => x !== id) };
}

/** Thời lượng theo id, gồm cả địa điểm và mục riêng. */
function durations(plan: Plan, places: Place[]): Map<string, number> {
  return new Map([
    ...places.map((p): [string, number] => [p.id, p.durationMin]),
    ...Object.entries(plan.custom).map(([id, c]): [string, number] => [id, c.durationMin]),
  ]);
}

/**
 * Chọn buổi: bestSlot của ngày đầu tiên còn chỗ; 'bat-ky' → buổi đầu tiên còn chỗ; hết chỗ → chưa xếp.
 * Kiểm tra chỗ bằng tổng durationMin (cần `known` để biết thời lượng các điểm đã xếp).
 */
export function addToPlan(plan: Plan, place: Place, known: Place[] = []): Plan {
  if (placeAt(plan, place.id) !== null) return plan;
  const dur = durations(plan, known);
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

/** Bỏ khỏi lịch. Mục riêng bị xoá hẳn cùng ghi chú; ghi chú của địa điểm được giữ. */
export function removeFromPlan(plan: Plan, id: string): Plan {
  const next = stripId(plan, id);
  if (!isCustom(plan, id)) return next;
  const custom = { ...next.custom };
  const notes = { ...next.notes };
  delete custom[id];
  delete notes[id];
  return { ...next, custom, notes };
}

const isTarget = (plan: Plan, slot: SlotKey | 'unscheduled') =>
  slot === 'unscheduled' || activeSlotKeys(plan.days).includes(slot);

/** Đưa điểm (mới hoặc đã có trong lịch) xuống cuối buổi. */
export function addToSlot(plan: Plan, id: string, slot: SlotKey | 'unscheduled'): Plan {
  if (!isTarget(plan, slot) || placeAt(plan, id) === slot) return plan;
  if (id.startsWith('c_') && !isCustom(plan, id)) return plan;
  return movePlace(plan, id, slot, Infinity);
}

export function addCustom(plan: Plan, slot: SlotKey | 'unscheduled', item: CustomItem): Plan {
  const title = cleanTitle(item.title);
  if (!title || !Number.isFinite(item.durationMin)) return plan;
  if (!isTarget(plan, slot) || Object.keys(plan.custom).length >= MAX_CUSTOM) return plan;
  let n = 1;
  while (Object.hasOwn(plan.custom, `c_${n}`)) n++;
  const id: CustomId = `c_${n}`;
  const custom = { ...plan.custom, [id]: { title, durationMin: cleanDuration(item.durationMin) } };
  return movePlace({ ...plan, custom }, id, slot, Infinity);
}

export function updateCustom(plan: Plan, id: CustomId, patch: Partial<CustomItem>): Plan {
  if (!isCustom(plan, id)) return plan;
  const old = plan.custom[id];
  const title = cleanTitle(patch.title ?? '') || old.title;
  const durationMin = Number.isFinite(patch.durationMin) ? cleanDuration(patch.durationMin!) : old.durationMin;
  if (title === old.title && durationMin === old.durationMin) return plan;
  return { ...plan, custom: { ...plan.custom, [id]: { title, durationMin } } };
}

function withDayStart(plan: Plan, dayStart: NonNullable<Plan['dayStart']>): Plan {
  const next = { ...plan };
  if (Object.keys(dayStart).length) next.dayStart = dayStart;
  else delete next.dayStart;
  return next;
}

/** Đổi giờ xuất phát của một ngày, kẹp trong 5:00–10:00. Trùng giờ mặc định thì không lưu. */
export function setDayStart(plan: Plan, day: DayNumber, minutes: number): Plan {
  if (!Number.isFinite(minutes)) return plan;
  const value = Math.min(MAX_DAY_START, Math.max(MIN_DAY_START, Math.round(minutes)));
  if (value === (plan.dayStart?.[day] ?? DEFAULT_DAY_START)) return plan;
  const dayStart = { ...plan.dayStart, [day]: value };
  if (value === DEFAULT_DAY_START) delete dayStart[day];
  return withDayStart(plan, dayStart);
}

function readDayStart(raw: unknown): NonNullable<Plan['dayStart']> {
  const o = asObject(raw) ?? {};
  const dayStart: NonNullable<Plan['dayStart']> = {};
  for (const day of DAY_NUMBERS) {
    const v = o[day];
    if (typeof v !== 'number' || !Number.isInteger(v) || v === DEFAULT_DAY_START) continue;
    if (v >= MIN_DAY_START && v <= MAX_DAY_START) dayStart[day] = v;
  }
  return dayStart;
}

/** Ghi chú trống thì xoá. Không cắt khoảng trắng để còn gõ tiếp được trong ô nhập. */
export function setNote(plan: Plan, id: string, text: string): Plan {
  const note = text.trim() ? cut(text, MAX_NOTE) : '';
  if (note === (plan.notes[id] ?? '')) return plan;
  const notes = { ...plan.notes };
  if (note) notes[id] = note;
  else delete notes[id];
  return { ...plan, notes };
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
  return { ...plan, days, slots, unscheduled: [...plan.unscheduled, ...overflow] };
}

/**
 * Lên hoặc xuống một bước theo thứ tự đi trong ngày: hết buổi thì sang buổi kề bên. Mục chưa xếp chỉ
 * đổi chỗ trong danh sách. Đang ở đầu hay cuối ngày thì trả lại đúng lịch cũ.
 */
export function stepPlace(plan: Plan, id: string, dir: 1 | -1): Plan {
  const at = placeAt(plan, id);
  if (!at) return plan;
  const list = at === 'unscheduled' ? plan.unscheduled : plan.slots[at]!;
  const i = list.indexOf(id) + dir;
  if (i >= 0 && i < list.length) return movePlace(plan, id, at, i);
  if (at === 'unscheduled') return plan;
  const sameDay = activeSlotKeys(plan.days).filter((k) => dayOf(k) === dayOf(at));
  const next = sameDay[sameDay.indexOf(at) + dir];
  return next ? movePlace(plan, id, next, dir > 0 ? 0 : Infinity) : plan;
}

/**
 * Thay các buổi bằng lịch gợi ý nhưng giữ những gì người dùng tự làm ra: ghi chú, ngày đi, số người,
 * điểm chưa xếp và mục riêng. Mục riêng ở lại buổi cũ nếu còn đủ giờ, không thì vào "Chưa xếp".
 */
export function applySuggested(
  plan: Plan,
  suggestion: Plan,
  places: Place[],
  drive: (a: string, b: string) => number,
): Plan {
  const known = new Set(places.map((p) => p.id));
  let next: Plan = { ...emptyPlan(plan.days), custom: plan.custom, notes: { ...suggestion.notes, ...plan.notes } };
  for (const k of activeSlotKeys(plan.days)) next.slots[k] = (suggestion.slots[k] ?? []).filter((id) => known.has(id));
  if (plan.startDate !== undefined) next.startDate = plan.startDate;
  if (plan.people !== undefined) next.people = plan.people;
  next = withDayStart(next, { ...suggestion.dayStart });

  const rest = plan.unscheduled.filter((id) => !isCustom(plan, id) && placeAt(next, id) === null);
  next.unscheduled = [...next.unscheduled, ...rest];
  for (const id of Object.keys(plan.custom)) {
    const was = placeAt(plan, id);
    const slot = was && was !== 'unscheduled' ? was : null;
    const kept = slot ? addToSlot(next, id, slot) : next;
    next = slot && !slotLoad(kept, slot, places, drive).overloaded ? kept : addToSlot(next, id, 'unscheduled');
  }
  return next;
}

export interface Leg { from: string; to: string; minutes: number }
/** `home`: chặng cuối ngày (về Buôn Ma Thuột hay về chỗ ngủ), đã nằm trong `legs`. */
export interface SlotLoad { usedMin: number; capacityMin: number; overloaded: boolean; legs: Leg[]; home?: Leg }
export interface RouteStop {
  id: string;
  driveMin: number;
  durationMin: number;
  /** Giờ tour bắt đầu (phút từ 0h), chỉ có ở buổi sáng; tới sớm thì chờ `waitMin`. */
  fixedMin?: number;
  waitMin: number;
}

const clockMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Đi từ đâu, về đâu của một ngày (xem `dayEnds.ts`). `places` phải có các chỗ lưu trú trong lịch. */
export function dayEnds(plan: Plan, day: number, places: Place[]): DayEnds {
  const lodging = new Set(places.filter((p) => p.category === 'luu-tru').map((p) => p.id));
  const keys = activeSlotKeys(plan.days);
  const days = Array.from({ length: day }, (_, i) =>
    keys
      .filter((k) => dayOf(k) === i + 1)
      .flatMap((k) => (plan.slots[k] ?? []).filter((id) => !isCustom(plan, id)).map((id) => ({ id, late: /-(chieu|toi)$/.test(k) }))),
  );
  return dayChain(days, (id) => lodging.has(id))[day - 1];
}

/**
 * Đường đi trong một buổi, dùng chung cho mức đầy và dòng thời gian. Xuất phát từ địa điểm gần nhất
 * ở các buổi trước trong ngày, không có thì từ chỗ ngủ đêm trước. Mục riêng không có chặng lái xe.
 */
export function slotRoute(
  plan: Plan,
  key: SlotKey,
  places: Place[],
  drive: (a: string, b: string) => number,
): { stops: RouteStop[]; legs: Leg[]; end: string; to: string } {
  const day = dayOf(key);
  const earlier = activeSlotKeys(plan.days).filter((k) => dayOf(k) === day);
  const before = earlier.slice(0, earlier.indexOf(key)).flatMap((k) => plan.slots[k] ?? []);
  const ends = dayEnds(plan, day, places);
  let from = before.filter((id) => !isCustom(plan, id)).pop() ?? ends.from;

  const dur = durations(plan, places);
  const legs: Leg[] = [];
  // Giờ cố định chỉ tính ở buổi sáng, buổi duy nhất bắt đầu theo giờ xuất phát của ngày.
  const morning = slotOf(key) === 'sang';
  const fixed = new Map(morning ? places.flatMap((p) => (p.startsAt ? [[p.id, clockMin(p.startsAt)] as const] : [])) : []);
  let clock = plan.dayStart?.[day as DayNumber] ?? DEFAULT_DAY_START;
  const stops = (plan.slots[key] ?? []).map((id): RouteStop => {
    let driveMin = 0;
    if (!isCustom(plan, id)) {
      driveMin = drive(from, id);
      legs.push({ from, to: id, minutes: driveMin });
      from = id;
    }
    const durationMin = dur.get(id) ?? 0;
    const fixedMin = fixed.get(id);
    clock += driveMin;
    const waitMin = fixedMin === undefined ? 0 : Math.max(0, fixedMin - clock);
    clock += waitMin + durationMin;
    return { id, driveMin, durationMin, waitMin, ...(fixedMin !== undefined && { fixedMin }) };
  });
  return { stops, legs, end: from, to: ends.to };
}

export function slotLoad(
  plan: Plan,
  key: SlotKey,
  places: Place[],
  drive: (a: string, b: string) => number,
): SlotLoad {
  const capacityMin = SLOT_CAPACITY[slotOf(key)];
  const { stops, legs, end, to } = slotRoute(plan, key, places, drive);
  if (stops.length === 0) return { usedMin: 0, capacityMin, overloaded: false, legs: [] };

  // Đường về tính vào buổi cuối cùng có điểm của ngày, không phải buổi cuối trên lý thuyết.
  const lastOfDay = activeSlotKeys(plan.days).filter((k) => dayOf(k) === dayOf(key) && plan.slots[k]?.length).pop();
  const home = key === lastOfDay && end !== to ? { from: end, to, minutes: drive(end, to) } : undefined;
  if (home) legs.push(home);

  const usedMin =
    stops.reduce((s, x) => s + x.waitMin + x.durationMin, 0) + legs.reduce((s, l) => s + l.minutes, 0);
  return { usedMin, capacityMin, overloaded: usedMin > capacityMin, legs, ...(home && { home }) };
}

const asObject = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

function readCustom(raw: unknown): Plan['custom'] {
  const custom: Plan['custom'] = {};
  let count = 0;
  for (const [id, value] of Object.entries(asObject(raw) ?? {})) {
    const item = asObject(value);
    if (count >= MAX_CUSTOM || !CUSTOM_ID.test(id) || typeof item?.title !== 'string') continue;
    const title = cleanTitle(item.title);
    const min = item.durationMin;
    if (!title || typeof min !== 'number' || !Number.isFinite(min)) continue;
    custom[id as CustomId] = { title, durationMin: cleanDuration(min) };
    count++;
  }
  return custom;
}

function isDate(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const t = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(v);
}

/** Nhận lịch v1 hoặc v2 không tin cậy (bộ nhớ, link) và trả về Plan v2 sạch, hoặc null nếu hỏng. */
export function upgradePlan(raw: unknown, known: Set<string>): Plan | null {
  const o = asObject(raw);
  if (!o || (o.v !== 1 && o.v !== 2)) return null;
  if (o.days !== 2 && o.days !== 2.5 && o.days !== 3) return null;
  const rawSlots = asObject(o.slots);
  if (!rawSlots || !Array.isArray(o.unscheduled)) return null;

  const v2 = o.v === 2;
  const plan = emptyPlan(o.days);
  if (v2) plan.custom = readCustom(o.custom);

  const seen = new Set<string>();
  const take = (list: unknown): string[] =>
    (Array.isArray(list) ? list : []).filter((id): id is string => {
      if (typeof id !== 'string' || seen.has(id) || !(known.has(id) || isCustom(plan, id))) return false;
      seen.add(id);
      return true;
    });

  // Buổi đang dùng được đọc trước, nên id trùng được giữ lại ở lịch chứ không ở "Chưa xếp".
  const active = activeSlotKeys(plan.days);
  for (const k of active) plan.slots[k] = take(rawSlots[k]);
  plan.unscheduled = take(o.unscheduled);
  for (const k of activeSlotKeys(3)) if (!active.includes(k)) plan.unscheduled.push(...take(rawSlots[k]));
  plan.unscheduled.push(...take(Object.keys(plan.custom)));

  if (!v2) return plan;
  for (const [id, note] of Object.entries(asObject(o.notes) ?? {})) {
    if (typeof note !== 'string' || !note.trim()) continue;
    if (known.has(id) || isCustom(plan, id)) plan.notes[id] = cut(note, MAX_NOTE);
  }
  if (isDate(o.startDate)) plan.startDate = o.startDate;
  const people = o.people;
  if (typeof people === 'number' && Number.isInteger(people) && people >= 1 && people <= MAX_PEOPLE) {
    plan.people = people;
  }
  return withDayStart(plan, readDayStart(o.dayStart));
}
