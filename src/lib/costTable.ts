/**
 * Bảng giá của từng khoản và từng điểm, không kèm chữ của nguồn (Cẩm nang nặng): bảng chi phí và dòng
 * "Vé và món" của ngày cùng đọc ở đây nên không nói trái nhau.
 */
import type { Place } from '../data/types';

export type Per = 'chia' | 'moi';
export type Unit = 'ngày' | 'đêm';
export type Range = [low: number, high: number];

export interface SuggestionDef {
  id: string;
  name: string;
  per: Per;
  /** Chỉ gợi ý khi điểm này có trong lịch. */
  placeId?: string;
  /** Các con số trích từ dữ liệu có nguồn. */
  numbers: number[];
  sourceId: string;
  /** Một giá duy nhất (tính được) thì điền sẵn; không có thì dòng mang khoảng `numbers`. */
  amount?: (people: number) => number | null;
  /** Nguồn không nói giá cho đoàn đông hơn chừng này. */
  maxPeople?: number;
  note?: string;
  /** Giá của nguồn là cho một ngày hoặc một đêm. */
  unit?: Unit;
  /** Ngày xem, khi khác ngày chung của Cẩm nang. */
  checkedAt?: string;
  /** Không mời thêm nữa; giữ để dòng đã lưu vẫn hiểu được. */
  retired?: true;
}

export const SUGGESTIONS: SuggestionDef[] = [
  {
    id: 'yok-don-tour', name: 'Tour voi Yok Đôn (nửa ngày)', per: 'chia', placeId: 'yok-don-voi', sourceId: 'yokdon-tour',
    numbers: [850_000, 650_000], maxPeople: 10, amount: (n) => (n <= 10 ? 850_000 + 650_000 * (n - 1) : null), note: 'chưa gồm vé vào vườn',
  },
  { id: 'yok-don-ve', name: 'Vé vào vườn Yok Đôn', per: 'moi', placeId: 'yok-don-voi', sourceId: 'yokdon-tour', numbers: [60_000], amount: () => 60_000, note: 'người lớn' },
  { id: 'com-yok-don', name: 'Bữa trưa ở Yok Đôn', per: 'moi', placeId: 'yok-don-voi', sourceId: 'yokdon-an', numbers: [100_000, 300_000], note: 'đặt theo thực đơn', checkedAt: '2026-12-25' },
  {
    id: 'thuyen-ho-lak', name: 'Thuyền độc mộc hồ Lắk', per: 'chia', placeId: 'ho-lak', sourceId: 'gsm-holak', numbers: [150_000],
    amount: (n) => Math.ceil(n / 2) * 150_000, note: 'một thuyền 2 khách, giờ chạy hỏi tại chỗ', checkedAt: '2026-12-25',
  },
  { id: 'bao-tang-dak-lak', name: 'Vé Bảo tàng Đắk Lắk', per: 'moi', placeId: 'bao-tang-dak-lak', sourceId: 'bt-daklak', numbers: [30_000], amount: () => 30_000, note: 'người lớn, biểu phí 2019' },
  { id: 'nha-day', name: 'Vé Nhà đày Buôn Ma Thuột', per: 'moi', placeId: 'nha-day-buon-ma-thuot', sourceId: 'bt-daklak', numbers: [30_000], amount: () => 30_000, note: 'người lớn, biểu phí 2019' },
  { id: 'bao-tang-ca-phe', name: 'Vé Bảo tàng Thế giới Cà phê', per: 'moi', placeId: 'bao-tang-the-gioi-ca-phe', sourceId: 'wcm-faq', numbers: [150_000, 165_000], note: 'các nguồn ghi khác nhau' },
  { id: 'dray-nur', name: 'Vé thác Dray Nur', per: 'moi', placeId: 'dray-nur', sourceId: 'tt-dray-nur', numbers: [50_000], amount: () => 50_000, note: 'người lớn, bảng giá tại cổng 7/2026', checkedAt: '2026-12-26' },
  { id: 'cau-treo', name: 'Vé cổng cầu treo Buôn Đôn', per: 'moi', placeId: 'cau-treo-buon-don', sourceId: 'ticketgo-bandon', numbers: [40_000, 50_000], note: 'lễ Tết có thể cao hơn' },
  { id: 'ea-kao', name: 'Vé khu du lịch hồ Ea Kao', per: 'moi', placeId: 'ho-ea-kao', sourceId: 'vexere-eakao', numbers: [30_000], amount: () => 30_000 },
  { id: 'dray-sap', name: 'Vé thác Dray Sáp', per: 'moi', placeId: 'thac-dray-sap', sourceId: 'chi-phi-n19', numbers: [40_000, 60_000], note: 'giá ghi chung cho cụm Dray Nur - Dray Sáp', checkedAt: '2026-12-26' },
  { id: 'kotam', name: 'Vé khu du lịch KoTam', per: 'moi', placeId: 'kotam', sourceId: 'chi-phi-n20', numbers: [20_000, 40_000], note: 'người lớn, các nguồn ghi khác nhau', checkedAt: '2026-12-26' },
  { id: 'troh-bu', name: 'Vé vườn Troh Bư', per: 'moi', placeId: 'vuon-troh-bu', sourceId: 'chi-phi-n20', numbers: [30_000, 35_000], note: 'người lớn, các nguồn ghi khác nhau', checkedAt: '2026-12-26' },
  { id: 'suoi-ong', name: 'Vé khu du lịch Suối Ong', per: 'moi', placeId: 'suoi-ong', sourceId: 'chi-phi-n20', numbers: [30_000], amount: () => 30_000, checkedAt: '2026-12-26' },
  { id: 'aeroco', name: 'Tour nông trại Aeroco', per: 'moi', placeId: 'aeroco-farm', sourceId: 'aeroco', numbers: [250_000], amount: () => 250_000 },
  { id: 'thue-o-to', name: 'Thuê ô tô tự lái', per: 'chia', unit: 'ngày', sourceId: 'thue-bmt', numbers: [600_000, 1_100_000], note: 'tuỳ xe 5 hay 7 chỗ' },
  { id: 'thue-xe-may', name: 'Thuê 1 xe máy', per: 'chia', unit: 'ngày', sourceId: 'chi-phi-n18', numbers: [100_000, 180_000], note: 'tuỳ tiệm và loại xe', checkedAt: '2026-12-26' },
  { id: 'taxi', name: 'Taxi sân bay, một lượt', per: 'chia', sourceId: 'vna-san-bay', numbers: [150_000, 200_000], note: 'trang không ghi ngày' },
  { id: 'phong-pho-thong', name: 'Khách sạn phổ thông, trung tâm', per: 'chia', unit: 'đêm', sourceId: 'bmth-site', numbers: [470_000, 1_080_000], note: 'theo Khách sạn Buôn Ma Thuột', checkedAt: '2026-12-25' },
  { id: 'phong-kha', name: 'Khách sạn tầm trung khá', per: 'chia', unit: 'đêm', sourceId: 'sgbm-home', numbers: [1_050_000], note: 'phòng Superior, khách sạn Sài Gòn - Ban Mê', checkedAt: '2026-12-26' },
  { id: 'phong', name: 'Phòng khách sạn', per: 'chia', unit: 'đêm', sourceId: 'vne-cam-nang', numbers: [300_000, 900_000], note: 'số cũ, bài 1/2024', retired: true },
  { id: 'xe-khach', name: 'Xe giường nằm TP.HCM, một chiều', per: 'moi', sourceId: 'lv-mia', numbers: [320_000, 500_000], note: 'hai nhà xe', checkedAt: '2026-12-25' },
];

/** Giá ghi ngay ở điểm (không phải chỗ ngủ), dùng khi Cẩm nang chưa có khoản riêng. */
export function placeDef(place: Place): SuggestionDef | undefined {
  const { priceFrom: from, priceTo: to } = place;
  if (from === undefined || place.category === 'luu-tru') return undefined;
  const numbers = to === undefined || to === from ? [from] : [from, to];
  return {
    id: `diem:${place.id}`,
    name: `${place.category === 'an-uong' ? 'Ăn ở' : 'Chi ở'} ${place.name.split(':')[0]}`,
    per: 'moi',
    placeId: place.id,
    sourceId: '',
    numbers,
    ...(numbers.length === 1 && { amount: () => from }),
    checkedAt: place.verifiedAt,
  };
}

/** Bữa ăn tại chỗ là tuỳ chọn: tự điền thì dễ tính hai lần với quán đã xếp. */
const OPTIONAL = ['com-yok-don'];

/** Chỉ coi là miễn phí khi dữ liệu nói vậy: nhãn, hoặc chữ vé ghi miễn phí mà không kèm số tiền. */
const isFree = (p: Place) =>
  p.priceTo === undefined && (!!p.goodFor?.includes('mien-phi') || (/miễn phí/i.test(p.ticket ?? '') && !/\d\.\d{3}/.test(p.ticket ?? '')));

/** Các khoản phải trả ở một điểm: khoản riêng đã biết, không thì giá ghi ở điểm. Rỗng là miễn phí, null là chưa biết giá. */
export function placeCosts(place: Place): SuggestionDef[] | null {
  const defs = SUGGESTIONS.filter((s) => s.placeId === place.id && !s.retired && !OPTIONAL.includes(s.id));
  if (defs.length) return defs;
  const own = placeDef(place);
  return own ? [own] : isFree(place) ? [] : null;
}

/** Tiền cả nhóm trả cho một khoản: [thấp, cao]; null là nguồn không nói giá cho đoàn đông chừng này. */
export function groupCost(def: SuggestionDef, people: number): Range | null {
  const heads = def.per === 'moi' ? people : 1;
  if (!def.amount) return [Math.min(...def.numbers) * heads, Math.max(...def.numbers) * heads];
  const amount = def.amount(people);
  return amount === null ? null : [amount * heads, amount * heads];
}

/** Chia không hết thì làm tròn lên 1.000đ để góp không bị thiếu. */
export const splitMoney = (n: number, people: number) => (n % people ? Math.ceil(n / people / 1000) * 1000 : n / people);
