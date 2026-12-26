/** Chi phí: đọc số tiền, cộng và chia đầu người, gợi ý giá có nguồn. */
import { GUIDE, GUIDE_VERIFIED_AT } from '../content/guide';
import { PLACES } from '../data/places';
import type { Place } from '../data/types';
import { placeCosts, placeDef, splitMoney, SUGGESTIONS, type Per, type Range, type SuggestionDef, type Unit } from './costTable';
import { activeSlotKeys, placeAt, type DayLength, type Plan } from './itinerary';

export { SUGGESTIONS, type Per, type Range, type SuggestionDef, type Unit };

export interface BudgetRow {
  id: string;
  name: string;
  amount: number | null;
  /** `chia`: số tiền cho cả nhóm; `moi`: mỗi người chừng đó. */
  per: Per;
  /** Gợi ý đã sinh ra dòng này. */
  goiY?: string;
  /** Số tiền tính theo số người từ gợi ý, cho tới khi người dùng tự gõ. */
  auto?: true;
  /** Số ngày hoặc đêm người dùng chọn; để trống thì theo độ dài lịch. */
  times?: number;
  /** `amount` là giá một ngày (một đêm). Dòng lưu từ bản trước không có: số đã gõ là cả khoản. */
  donVi?: true;
}

export const MAX_TIMES = 14;
export const defaultTimes = (unit: Unit, days: DayLength): number => Math.ceil(days) - (unit === 'đêm' ? 1 : 0);

export const MAX_AMOUNT = 10_000_000_000;

/** null là để trống, undefined là gõ sai. Nhận "600.000", "600k", "1,5tr", "1tr5", "1,5 triệu". */
export function parseMoney(text: string): number | null | undefined {
  const s = text.normalize('NFC').toLowerCase().replace(/\s/g, '').replace(/(đ|₫|vnd)$/, '');
  if (!s) return null;
  let value: number;
  const unit = /^(\d+(?:[.,]\d{1,2})?)(k|tr|triệu)$/.exec(s);
  const mixed = /^(\d+)(?:tr|triệu)(\d{1,3})$/.exec(s); // "1tr5" là 1.500.000
  if (unit) value = Math.round(Number(unit[1].replace(',', '.')) * (unit[2] === 'k' ? 1000 : 1_000_000));
  else if (mixed) value = Number(mixed[1]) * 1_000_000 + Number(mixed[2].padEnd(6, '0'));
  else if (/^(\d+|\d{1,3}(\.\d{3})+|\d{1,3}(,\d{3})+)$/.test(s)) value = Number(s.replace(/[.,]/g, ''));
  else return undefined;
  return value <= MAX_AMOUNT ? value : undefined;
}

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
export const formatMoney = (n: number): string => `${number.format(n)}đ`;

/** Số tiền đang tính của một dòng; dòng tự động đổi theo số người. */
export function rowAmount(row: BudgetRow, people: number): number | null {
  if (!row.auto) return row.amount;
  return defOf(row.goiY)?.amount?.(people) ?? null;
}

export const formatRange = (low: number, high: number): string =>
  low === high ? formatMoney(low) : `${number.format(low)}–${formatMoney(high)}`;

const million = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Tổng dạng khoảng thì làm tròn ra ngoài, tính bằng triệu khi đủ lớn. */
export function formatTotal(low: number, high: number): string {
  if (low === high) return formatMoney(low);
  if (low < 100_000 || high < 1_000_000) return `Khoảng ${formatRange(low, high)}`;
  return `Khoảng ${million.format(Math.floor(low / 100_000) / 10)}–${million.format(Math.ceil(high / 100_000) / 10)} triệu`;
}

export interface RowPrice {
  unit?: Unit;
  /** Số ngày hoặc đêm; 1 nếu giá không tính theo ngày. */
  times: number;
  /** Số người được nhân vào; 1 nếu số tiền là cho cả nhóm. */
  heads: number;
  /** Một đơn vị: [thấp, cao]; null là chưa có số nào. */
  price: Range | null;
  total: Range | null;
}

/** Khoảng giá của nguồn, quy theo cách tính của dòng. */
function sourced(def: SuggestionDef, per: Per, people: number): Range {
  const convert = (n: number) => (per === def.per ? n : per === 'moi' ? Math.ceil(n / people / 1000) * 1000 : n * people);
  return [convert(Math.min(...def.numbers)), convert(Math.max(...def.numbers))];
}

export function priceRow(row: BudgetRow, people: number, days: DayLength): RowPrice {
  const def = defOf(row.goiY);
  const unit = def?.unit;
  const times = !unit ? 1 : (row.times ?? (row.amount !== null && !row.donVi ? 1 : defaultTimes(unit, days)));
  const heads = row.per === 'moi' ? people : 1;
  const amount = rowAmount(row, people);
  // Nguồn chỉ ghi khoảng giá và người dùng chưa gõ số của mình.
  const price: Range | null = amount !== null ? [amount, amount] : def && !def.amount ? sourced(def, row.per, people) : null;
  return { unit, times, heads, price, total: price && [price[0] * times * heads, price[1] * times * heads] };
}

export function totals(rows: BudgetRow[], people: number, days: DayLength = 2) {
  let low = 0;
  let high = 0;
  const missing: string[] = [];
  rows.forEach((r, i) => {
    const { total } = priceRow(r, people, days);
    if (!total) {
      const name = r.name.trim() || `khoản ${i + 1}`;
      missing.push(name.charAt(0).toLocaleLowerCase('vi') + name.slice(1));
      return;
    }
    low += total[0];
    high += total[1];
  });
  const split = (n: number) => splitMoney(n, people);
  return { low, high, perLow: split(low), perHigh: split(high), ranged: low !== high, rounded: low % people !== 0, missing };
}

const date = (iso: string) => iso.split('-').reverse().join('/');
const SOURCES = new Map(GUIDE.flatMap((s) => s.sources.map((x) => [x.id, x] as const)));

const range = ([low, high = low]: number[]) => (low === high ? formatMoney(low) : `${number.format(low)}-${formatMoney(high)}`);

export interface Suggestion {
  id: string;
  name: string;
  per: Per;
  amount: number | null;
  auto?: true;
  hint: string;
  /** Câu dưới dòng đang hiện khoảng giá: không nhắc lại con số. */
  note: string;
  donVi?: true;
  placeId?: string;
  url?: string;
  source?: string;
}

export function resolveSuggestion(def: SuggestionDef, people: number): Suggestion {
  const amount = def.amount?.(people) ?? null;
  const beyond = def.maxPeople !== undefined && people > def.maxPeople;
  const price =
    amount === null
      ? `${range(def.numbers)}${def.per === 'moi' ? ' một người' : ''}${def.unit ? ` một ${def.unit}` : ''}`
      : `${formatMoney(amount)}${def.per === 'moi' ? ' một người' : def.numbers.length > 1 || amount !== def.numbers[0] ? ` cho ${people} người` : ''}`;
  const source = SOURCES.get(def.sourceId);
  const checked = date(def.checkedAt ?? GUIDE_VERIFIED_AT);
  return {
    id: def.id,
    name: def.name,
    per: def.per,
    amount,
    ...(def.amount && { auto: true as const }),
    ...(def.unit && { donVi: true as const }),
    placeId: def.placeId,
    note: `${def.note ? `${def.note.charAt(0).toUpperCase()}${def.note.slice(1)}. ` : ''}Xem ngày ${checked}.`,
    hint: beyond
      ? `Nguồn chỉ có giá tới ${def.maxPeople} người một nhóm. Hỏi lại rồi nhập tay. Xem ngày ${checked}.`
      : `Tham khảo ${price}${def.note ? `, ${def.note}` : ''}. Xem ngày ${checked}.`,
    ...(!source && def.placeId && { note: `Theo giá ghi ở trang điểm. Xem ngày ${checked}.` }),
    url: source?.url,
    source: source && new URL(source.url).hostname.replace(/^www\./, ''),
  };
}

export const suggestionsFor = (plan: Plan, people: number): Suggestion[] =>
  SUGGESTIONS.filter((s) => !s.retired && (!s.placeId || placeAt(plan, s.placeId) !== null)).map((s) => resolveSuggestion(s, people));

/** Khoản gợi ý theo mã, kể cả khoản lấy từ giá của một điểm. */
export function defOf(id: string | undefined, places: Place[] = PLACES): SuggestionDef | undefined {
  if (!id?.startsWith('diem:')) return SUGGESTIONS.find((s) => s.id === id);
  const place = places.find((p) => p.id === id.slice(5));
  return place && placeDef(place);
}

/** Vé và ăn của các điểm đã xếp buổi: khoản tự điền, và tên những nơi chưa có giá. */
export function planCosts(plan: Plan, people: number, places: Place[] = PLACES): { rows: BudgetRow[]; missing: string[] } {
  const byId = new Map(places.map((p) => [p.id, p]));
  const rows: BudgetRow[] = [];
  const missing: string[] = [];
  for (const id of activeSlotKeys(plan.days).flatMap((k) => plan.slots[k] ?? [])) {
    const place = byId.get(id);
    if (!place || place.category === 'luu-tru') continue;
    const defs = placeCosts(place);
    if (!defs) missing.push(place.name.split(':')[0]);
    for (const def of defs ?? []) {
      const s = resolveSuggestion(def, people);
      rows.push({ id: `lich:${s.id}`, name: s.name, amount: s.amount, per: s.per, goiY: s.id, ...(s.auto && { auto: s.auto }) });
    }
  }
  return { rows, missing };
}

/** Khoản lớn của chuyến đi: nhận ra qua mã gợi ý, hoặc qua tên khoản người dùng tự gõ. */
const has = (goiY: RegExp, name: RegExp) => (r: BudgetRow) => (r.goiY ? goiY.test(r.goiY) : name.test(r.name.normalize('NFC')));
const isTicket = has(/^xe-khach$/, /máy bay|vé bay|vé tàu|vé tới|vé đến|xe khách|giường nằm|limousine/i);
// "Dự phòng", "phòng khi phát sinh" không phải tiền phòng ngủ; "vé xe điện" không phải vé tới nơi.
const isRoom = has(/^phong/, /(^|[^ự]\s)phòng(?! khi)|khách sạn|nhà nghỉ|homestay|resort|chỗ ngủ|chỗ ở/i);
const isFood = (r: BudgetRow) =>
  has(/^com-/, /(^|\s)(ăn|bữa|cơm)(\s|$)/i)(r) || (!!r.goiY?.startsWith('diem:') && PLACES.some((p) => p.category === 'an-uong' && r.goiY === `diem:${p.id}`));

/**
 * Câu nói thật cạnh tổng: khoản lớn nào chưa có số tiền trong bảng. `missing` là tên nơi trong lịch chưa có giá:
 * đã có vài bữa mà còn quán chưa có giá thì tiền ăn vẫn thiếu.
 */
export function notIncluded(rows: BudgetRow[], people: number, days: DayLength, missing: string[] = []): string | null {
  const priced = rows.filter((r) => priceRow(r, people, days).total);
  const eats = missing.some((n) => PLACES.some((p) => p.category === 'an-uong' && p.name.split(':')[0] === n));
  const left = [
    !priced.some(isTicket) && 'vé tới Buôn Ma Thuột',
    !priced.some(isRoom) && 'phòng ngủ',
    !priced.some(isFood) ? 'ăn uống' : eats && 'các bữa còn lại',
  ].filter(Boolean);
  return left.length ? `Chưa gồm ${left.join(', ')}` : null;
}

export type Ride = 'xe-may' | 'o-to' | 'rieng';
export const RIDES: { id: Ride; label: string; goiY?: string }[] = [
  { id: 'xe-may', label: 'Thuê xe máy', goiY: 'thue-xe-may' },
  { id: 'o-to', label: 'Thuê ô tô', goiY: 'thue-o-to' },
  { id: 'rieng', label: 'Có xe riêng' },
];

/** Giá thác Dray Sáp ghi chung cho cả cụm: đi cả hai thác thì nhắc hỏi lại, không tự bỏ dòng nào. */
export function ticketWarning(goiY: string | undefined, fromPlan: BudgetRow[]): string | undefined {
  if (goiY !== 'dray-sap' || !fromPlan.some((r) => r.goiY === 'dray-nur')) return;
  return 'Nguồn ghi vé này cho cụm Dray Nur, Dray Sáp. Hỏi tại quầy xem có phải mua hai lần.';
}

const MAX_NAMED = 4;
/** "A, B, C, D và 3 nơi nữa"; danh sách có cả khoản tự thêm thì đếm bằng "khoản". */
export const shortList = (names: string[], unit: 'nơi' | 'khoản' = 'nơi'): string =>
  names.length <= MAX_NAMED ? names.join(', ') : `${names.slice(0, MAX_NAMED).join(', ')} và ${names.length - MAX_NAMED} ${unit} nữa`;
