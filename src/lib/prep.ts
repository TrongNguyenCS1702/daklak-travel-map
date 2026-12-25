/** Việc cần đặt, đồ mang theo, ngày nghỉ của điểm, và lưu phần "chỉ trên máy này". */
import { GUIDE } from '../content/guide';
import { PLACES } from '../data/places';
import type { Place, Slot } from '../data/types';
import { MAX_AMOUNT, MAX_TIMES, RIDES, type BudgetRow, type Ride } from './budget';
import { activeSlotKeys, placeAt, type DayNumber, type Plan } from './itinerary';
import { openAt } from './openHours';
import { dayDate, dayLabel } from './tripDate';

export type ListKey = 'dat' | 'mang';
export interface OwnItem { id: string; list: ListKey; text: string }
export interface PrepState {
  v: 1;
  /** Id các việc đã tick; giữ cả khi điểm tạm rời lịch. */
  done: string[];
  items: OwnItem[];
  rows: BudgetRow[];
  /** Trả lời "Đi bằng gì?". */
  xe?: Ride;
  /** Khoản theo lịch người dùng đã xoá, không tự thêm lại. */
  bo?: string[];
}
/** Việc sinh sẵn: từ lịch và từ Cẩm nang. */
export interface Task {
  id: string;
  title: string;
  detail?: string;
  placeId?: string;
  sectionId?: string;
  url?: string;
}

const PLACE = new Map(PLACES.map((p) => [p.id, p]));
const shortName = (p: Place) => p.name.split(':')[0];
const slug = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const guideItems = (sectionId: string) =>
  GUIDE.find((s) => s.id === sectionId)!.blocks.flatMap((b) => ('items' in b ? b.items : []));

const SLOT_NAME: Record<Slot, string> = { sang: 'sáng', trua: 'trưa', chieu: 'chiều', toi: 'tối' };
const BOOKING_TIP = /đặt (phòng |tour )?trước|đặt cọc|gọi trước|xin phép ban quản lý/i;
/** Chữ viết riêng; chỉ nói điều đã có trong places.json và guide.json. */
const OWN_TEXT: Record<string, { title: string; detail: string; url?: string }> = {
  'yok-don-voi': {
    title: 'Đặt tour voi Yok Đôn',
    detail: 'Đặt trên yokdonnationalpark.vn hoặc gọi 0961 382 323. Số khách mỗi ngày tuỳ số voi.',
    url: 'https://yokdonnationalpark.vn/',
  },
  'ho-lak': {
    title: 'Đi thuyền độc mộc hồ Lắk',
    detail: 'Đi ở bến buôn Jun. Tham khảo khoảng 150.000đ một thuyền 2 khách, chừng 30 phút; giờ chạy và nơi bán vé hỏi tại chỗ (xem 25/12/2026).',
    url: 'https://www.greensm.com/vn-vi/news/ho-lak-dak-lak',
  },
  'chu-yang-lak': {
    title: 'Xin phép leo Chư Yang Lak',
    detail: 'Hỏi Ban quản lý rừng hồ Lắk để xin phép trước khi leo.',
  },
};

function taskText(p: Place) {
  if (Object.hasOwn(OWN_TEXT, p.id)) return OWN_TEXT[p.id];
  const tip = p.tips.find((t) => (p.phone && t.includes(p.phone)) || BOOKING_TIP.test(t));
  // Có số điện thoại thôi thì chưa phải việc cần làm: mẹo phải nhắc gọi hay đặt trước.
  if (!tip) return null;
  return { title: p.phone ? `Gọi ${shortName(p)}` : `Đặt trước: ${shortName(p)}`, detail: tip, url: undefined };
}

/** Điểm trong lịch theo thứ tự buổi, rồi tới phần chưa xếp. */
function planned(plan: Plan): { id: string; when: string }[] {
  const inSlots = activeSlotKeys(plan.days).flatMap((key) => {
    const [day, slot] = key.split('-') as [string, Slot];
    const when = `${dayLabel(plan, Number(day) as DayNumber)}, ${SLOT_NAME[slot]}`;
    return (plan.slots[key] ?? []).map((id) => ({ id, when }));
  });
  return [...inSlots, ...plan.unscheduled.map((id) => ({ id, when: 'Chưa xếp buổi' }))];
}

const GENERAL_BOOKINGS = ['Vé máy bay hoặc xe khách', 'Ô tô hoặc xe máy thuê', 'Phòng nghỉ'];

export function bookingTasks(plan: Plan): Task[] {
  const fromPlan = planned(plan).flatMap(({ id, when }): Task[] => {
    const place = PLACE.get(id);
    const text = place && taskText(place);
    return text ? [{ id: `dat:${id}`, title: text.title, detail: `${when}. ${text.detail}`, url: text.url, placeId: id }] : [];
  });
  const general = GENERAL_BOOKINGS.map((label) => ({
    id: `dat:${slug(label)}`,
    title: label,
    detail: guideItems('dat-truoc').find((i) => i.label === label)?.detail,
    sectionId: 'dat-truoc',
  }));
  return [...fromPlan, ...general];
}

/** Đồ trong Cẩm nang; món gắn với điểm chỉ hiện khi điểm đó có trong lịch. */
export function packingItems(plan: Plan): Task[] {
  return guideItems('do-mang-theo').flatMap((item): Task[] => {
    const here = (item.placeIds ?? []).filter((id) => placeAt(plan, id) !== null);
    if (item.placeIds && !here.length) return [];
    const why = here.length ? `Cho: ${here.map((id) => shortName(PLACE.get(id)!)).join(', ')}.` : '';
    const detail = [item.detail, why].filter(Boolean).join(' ');
    return [{ id: `mang:${slug(item.label)}`, title: item.label, detail: detail || undefined, sectionId: 'do-mang-theo' }];
  });
}

export interface ClosedVisit { placeId: string; name: string; day: DayNumber; label: string; weekday: string }

export function closedVisits(plan: Plan): ClosedVisit[] {
  return activeSlotKeys(plan.days).flatMap((key) => {
    const day = Number(key.split('-')[0]) as DayNumber;
    const date = dayDate(plan, day);
    if (!date) return [];
    return (plan.slots[key] ?? [])
      .filter((id) => {
        const place = PLACE.get(id);
        const at = place && openAt(place, date.getDay(), 720);
        return at?.state === 'dong' && at.closedAllDay;
      })
      .map((id) => ({
        placeId: id,
        name: PLACE.get(id)!.name,
        day,
        label: dayLabel(plan, day),
        weekday: date.getDay() === 0 ? 'Chủ nhật' : `thứ ${['Hai', 'Ba', 'Tư', 'Năm', 'Sáu', 'Bảy'][date.getDay() - 1]}`,
      }));
  });
}

export const PREP_KEY = 'dl-prep-v1';
export const BACKUP_KEY = 'dl-prep-v1-backup';
export const MAX_ITEMS = 100;
export const MAX_ROWS = 60;
export const MAX_TEXT = 120;
export const MAX_NAME = 80;
const MAX_DONE = 300;
const MAX_RAW = 200_000;
const ID = /^(?!__)[\w:-]{1,60}$/;

export const emptyPrep = (): PrepState => ({ v: 1, done: [], items: [], rows: [] });

/** Cắt theo ký tự thật để không chẻ đôi emoji. */
export const cut = (s: string, max: number): string => Array.from(s).slice(0, max).join('');

const asObject = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

/** Chuỗi để so hai bản, không kể thứ tự khoá. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_, v) => (asObject(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));

/** Đọc chuỗi đã lưu. `damaged`: có thứ phải bỏ, nên giữ bản gốc lại. */
export function readPrep(raw: string): { state: PrepState; damaged: boolean } {
  let o: Record<string, unknown> | null = null;
  try {
    if (raw.length <= MAX_RAW) o = asObject(JSON.parse(raw));
  } catch {
    /* JSON hỏng */
  }
  if (!o || o.v !== 1 || !Array.isArray(o.done) || !Array.isArray(o.items) || !Array.isArray(o.rows)) {
    return { state: emptyPrep(), damaged: true };
  }
  const seen = new Set<string>();
  const freshId = (v: unknown): v is string => {
    if (typeof v !== 'string' || !ID.test(v) || seen.has(v)) return false;
    seen.add(v);
    return true;
  };
  const state = emptyPrep();
  state.done = [...new Set(o.done.filter((x): x is string => typeof x === 'string' && ID.test(x)))].slice(0, MAX_DONE);
  for (const value of o.items) {
    const x = asObject(value);
    if (state.items.length >= MAX_ITEMS || !x || typeof x.text !== 'string' || !x.text.trim()) continue;
    if ((x.list !== 'dat' && x.list !== 'mang') || !freshId(x.id)) continue;
    state.items.push({ id: x.id, list: x.list, text: cut(x.text, MAX_TEXT) });
  }
  for (const value of o.rows) {
    const x = asObject(value);
    if (state.rows.length >= MAX_ROWS || !x || typeof x.name !== 'string') continue;
    if ((x.per !== 'chia' && x.per !== 'moi') || !freshId(x.id)) continue;
    const a = x.amount;
    const amount = typeof a === 'number' && Number.isInteger(a) && a >= 0 && a <= MAX_AMOUNT ? a : null;
    const row: BudgetRow = { id: x.id, name: cut(x.name, MAX_NAME), amount, per: x.per };
    if (typeof x.goiY === 'string' && ID.test(x.goiY)) row.goiY = x.goiY;
    if (x.auto === true && row.goiY) row.auto = true;
    if (x.donVi === true && row.goiY) row.donVi = true;
    const n = x.times;
    if (row.goiY && typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= MAX_TIMES) row.times = n;
    state.rows.push(row);
  }
  const ride = RIDES.find((r) => r.id === o.xe);
  if (ride) state.xe = ride.id;
  const gone = Array.isArray(o.bo) ? o.bo.filter((x): x is string => typeof x === 'string' && ID.test(x)) : [];
  if (gone.length) state.bo = [...new Set(gone)].slice(0, MAX_DONE);
  return { state, damaged: canonical(state) !== canonical(o) };
}

/** Bản trong bộ nhớ, chỉ dùng khi trình duyệt không cho đọc hay ghi. */
let unsaved: PrepState | null = null;
/** Bản gốc hỏng chưa cất được; chưa cất xong thì không ghi đè khoá chính. */
let pendingBackup: string | null = null;

function writeBackup(): void {
  if (pendingBackup === null) return;
  window.localStorage.setItem(BACKUP_KEY, pendingBackup);
  pendingBackup = null;
}

export function loadPrep(): PrepState {
  if (unsaved) return unsaved;
  try {
    const raw = window.localStorage.getItem(PREP_KEY);
    if (raw === null) return emptyPrep();
    const { state, damaged } = readPrep(raw);
    if (damaged) {
      pendingBackup = raw;
      try {
        writeBackup();
      } catch {
        /* đầy bộ nhớ: savePrep thử lại trước khi ghi */
      }
    }
    return state;
  } catch {
    return emptyPrep();
  }
}

/** Trả về false nếu máy không cho lưu; bản mới vẫn giữ trong bộ nhớ. */
export function savePrep(state: PrepState): boolean {
  try {
    writeBackup();
    window.localStorage.setItem(PREP_KEY, JSON.stringify(state));
    unsaved = null;
    return true;
  } catch {
    unsaved = state;
    return false;
  }
}
