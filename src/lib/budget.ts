/** Chi phí: đọc số tiền, cộng và chia đầu người, gợi ý giá có nguồn. */
import { GUIDE, GUIDE_VERIFIED_AT } from '../content/guide';
import { placeAt, type Plan } from './itinerary';

export type Per = 'chia' | 'moi';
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
}

export const MAX_AMOUNT = 10_000_000_000;
/** Bằng giới hạn `people` của Plan trong itinerary.ts (ở đó không export). */
export const MAX_PEOPLE = 20;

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
  return SUGGESTIONS.find((s) => s.id === row.goiY)?.amount?.(people) ?? null;
}

export function totals(rows: BudgetRow[], people: number) {
  let total = 0;
  let filled = 0;
  for (const r of rows) {
    const amount = rowAmount(r, people);
    if (amount === null) continue;
    filled++;
    total += amount * (r.per === 'moi' ? people : 1);
  }
  // Chia không hết thì làm tròn lên 1.000đ để góp không bị thiếu.
  const rounded = total % people !== 0;
  const perPerson = rounded ? Math.ceil(total / people / 1000) * 1000 : total / people;
  return { total, perPerson, rounded, filled, count: rows.length };
}

const checked = GUIDE_VERIFIED_AT.split('-').reverse().join('/');
const SOURCES = new Map(GUIDE.flatMap((s) => s.sources.map((x) => [x.id, x] as const)));

export interface SuggestionDef {
  id: string;
  name: string;
  per: Per;
  /** Chỉ gợi ý khi điểm này có trong lịch. */
  placeId?: string;
  /** Các con số trích từ dữ liệu có nguồn. */
  numbers: number[];
  sourceId: string;
  /** Một giá duy nhất thì điền được; khoảng giá thì để người dùng tự nhập. */
  amount?: (people: number) => number | null;
  /** Nguồn không nói giá cho đoàn đông hơn chừng này. */
  maxPeople?: number;
  note?: string;
}

const range = ([low, high]: number[]) => `${number.format(low)}-${formatMoney(high)}`;

export const SUGGESTIONS: SuggestionDef[] = [
  {
    id: 'yok-don-tour', name: 'Tour voi Yok Đôn (nửa ngày)', per: 'chia', placeId: 'yok-don-voi', sourceId: 'yokdon-tour',
    numbers: [850_000, 650_000], maxPeople: 10, amount: (n) => (n <= 10 ? 850_000 + 650_000 * (n - 1) : null), note: 'chưa gồm vé vào vườn',
  },
  { id: 'yok-don-ve', name: 'Vé vào vườn Yok Đôn', per: 'moi', placeId: 'yok-don-voi', sourceId: 'yokdon-tour', numbers: [60_000], amount: () => 60_000, note: 'người lớn' },
  { id: 'bao-tang-dak-lak', name: 'Vé Bảo tàng Đắk Lắk', per: 'moi', placeId: 'bao-tang-dak-lak', sourceId: 'bt-daklak', numbers: [30_000], amount: () => 30_000, note: 'người lớn, biểu phí 2019' },
  { id: 'nha-day', name: 'Vé Nhà đày Buôn Ma Thuột', per: 'moi', placeId: 'nha-day-buon-ma-thuot', sourceId: 'bt-daklak', numbers: [30_000], amount: () => 30_000, note: 'người lớn, biểu phí 2019' },
  { id: 'bao-tang-ca-phe', name: 'Vé Bảo tàng Thế giới Cà phê', per: 'moi', placeId: 'bao-tang-the-gioi-ca-phe', sourceId: 'wcm-faq', numbers: [150_000, 165_000], note: 'các nguồn ghi khác nhau' },
  { id: 'dray-nur', name: 'Vé thác Dray Nur', per: 'moi', placeId: 'dray-nur', sourceId: 'vexere-2026', numbers: [30_000, 40_000] },
  { id: 'cau-treo', name: 'Vé cổng cầu treo Buôn Đôn', per: 'moi', placeId: 'cau-treo-buon-don', sourceId: 'ticketgo-bandon', numbers: [40_000, 50_000], note: 'lễ Tết có thể cao hơn' },
  { id: 'ea-kao', name: 'Vé khu du lịch hồ Ea Kao', per: 'moi', placeId: 'ho-ea-kao', sourceId: 'vexere-eakao', numbers: [30_000], amount: () => 30_000 },
  { id: 'aeroco', name: 'Tour nông trại Aeroco', per: 'moi', placeId: 'aeroco-farm', sourceId: 'aeroco', numbers: [250_000], amount: () => 250_000 },
  { id: 'thue-o-to', name: 'Thuê ô tô tự lái (1 ngày)', per: 'chia', sourceId: 'thue-bmt', numbers: [600_000, 1_100_000], note: 'tuỳ xe 5 hay 7 chỗ' },
  { id: 'thue-xe-may', name: 'Thuê 1 xe máy (1 ngày)', per: 'chia', sourceId: 'vexere-anh-hung', numbers: [120_000, 180_000] },
  { id: 'taxi', name: 'Taxi sân bay, một lượt', per: 'chia', sourceId: 'vna-san-bay', numbers: [150_000, 200_000], note: 'trang không ghi ngày' },
  { id: 'phong', name: 'Phòng khách sạn (1 đêm)', per: 'chia', sourceId: 'vne-cam-nang', numbers: [300_000, 900_000], note: 'số cũ, bài 1/2024' },
  { id: 'xe-khach', name: 'Xe khách TP.HCM, một chiều', per: 'moi', sourceId: 'gsm-ben-nam', numbers: [320_000, 450_000], note: 'bài 5/2025' },
];

export interface Suggestion {
  id: string;
  name: string;
  per: Per;
  amount: number | null;
  auto?: true;
  hint: string;
  url?: string;
  source?: string;
}

export function resolveSuggestion(def: SuggestionDef, people: number): Suggestion {
  const amount = def.amount?.(people) ?? null;
  const beyond = def.maxPeople !== undefined && people > def.maxPeople;
  const price =
    amount === null
      ? `${range(def.numbers)}${def.per === 'moi' ? ' một người' : ''}`
      : `${formatMoney(amount)}${def.per === 'moi' ? ' một người' : def.numbers.length > 1 ? ` cho ${people} người` : ''}`;
  const source = SOURCES.get(def.sourceId);
  return {
    id: def.id,
    name: def.name,
    per: def.per,
    amount,
    ...(def.amount && { auto: true as const }),
    hint: beyond
      ? `Nguồn chỉ có giá tới ${def.maxPeople} người một nhóm. Hỏi lại rồi nhập tay. Xem ngày ${checked}.`
      : `Tham khảo ${price}${def.note ? `, ${def.note}` : ''}. Xem ngày ${checked}.`,
    url: source?.url,
    source: source && new URL(source.url).hostname.replace(/^www\./, ''),
  };
}

export const suggestionsFor = (plan: Plan, people: number): Suggestion[] =>
  SUGGESTIONS.filter((s) => !s.placeId || placeAt(plan, s.placeId) !== null).map((s) => resolveSuggestion(s, people));
