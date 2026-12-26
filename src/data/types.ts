export type Category = 'thien-nhien' | 'buon-lang' | 'an-uong' | 'ca-phe' | 'luu-tru';
export type Tier = 'goi-y' | 'them' | 'lan-sau';
export type Cluster = 'trung-tam' | 'ven-bmt' | 'nam-serepok' | 'tay-bac-buon-don' | 'ho-lak' | 'xa';
export type Slot = 'sang' | 'trua' | 'chieu' | 'toi';
export type GoodFor =
  | 'mua-nang'
  | 'mua-mua'
  | 'binh-minh'
  | 'hoang-hon'
  | 'chup-anh'
  | 'it-di-bo'
  | 'mien-phi'
  | 'tre-em'
  | 'chay';
export type Meal = 'sang' | 'trua' | 'chieu' | 'toi' | 'khuya';
export type CultureSectionId =
  | 'nha-dai'
  | 'nguoi-mnong-ho-lak'
  | 'cong-chieng'
  | 'voi'
  | 'ca-phe'
  | 'nen-va-khong-nen';

export interface Photo {
  src: string;
  credit: string;
  license: string;
  sourceUrl: string;
  /** Ảnh chụp gì, dùng cho thuộc tính alt. */
  alt?: string;
  /** Ảnh món hay ảnh minh hoạ, không chụp tại nơi này. */
  illustrative?: true;
}

export interface Place {
  id: string;
  name: string;
  category: Category;
  tier: Tier;
  cluster: Cluster;
  lngLat: [number, number];
  durationMin: number;
  bestSlot: Slot | 'bat-ky';
  why: string;
  tips: string[];
  photos: Photo[];
  /** Dữ liệu thật nằm ở placeDetails.json (tải khi mở trang chi tiết); điểm tự dựng trong test ghi thẳng ở đây. */
  sources?: string[];
  verifiedAt: string; // YYYY-MM-DD
  januaryNote?: string;
  ticket?: string;
  hours?: string;
  address?: string;
  cultureSection?: CultureSectionId;
  unlockAt3Days?: boolean;
  /** Giờ bắt đầu cố định "HH:MM" của buổi sáng (tour chạy đúng giờ), có nguồn như giờ mở cửa. */
  startsAt?: string;
  /** Giờ bắt đầu "HH:MM" của chuyến buổi chiều; chỉ ghi khi có nguồn nói có chuyến chiều. */
  afternoonAt?: string;
  /** Chưa xác minh còn hoạt động. */
  unverified?: true;
  /** Không hiện ở đâu; giữ lại để lịch cũ và link cũ còn đọc được tên. */
  hidden?: true;
  /** Toạ độ chỉ đúng tới đường hoặc xã; không ghi nghĩa là đúng điểm. */
  coordPrecision?: 'duong' | 'xa';
  /** Chỗ lên thuyền (ước chừng) của nơi ô tô không tới được. Chỉ đường và ma trận lái xe tới đây; ghim vẫn là `lngLat`. */
  board?: { lngLat: [number, number]; label: string };
  phone?: string;
  /** Giờ mở máy đọc được; nhiều khoảng một ngày thì nhiều phần tử. days: 0 là Chủ nhật; bỏ trống là mọi ngày. `to` nhỏ hơn hoặc bằng `from` là qua nửa đêm. */
  open?: { days?: number[]; from: string; to: string }[];
  highlights?: string[];
  goodFor?: GoodFor[];
  dishes?: string[];
  meals?: Meal[];
  /** Đồng, một người; chỗ ngủ là một phòng một đêm. */
  priceFrom?: number;
  priceTo?: number;
  priceNote?: string;
  singleSource?: true;
  /** Chỗ hợp chụp ảnh check-in; góc chụp nằm ở placeDetails.json. */
  checkin?: true;
}

export const CATEGORIES: Category[] = ['thien-nhien', 'buon-lang', 'an-uong', 'ca-phe', 'luu-tru'];
export const TIERS: Tier[] = ['goi-y', 'them', 'lan-sau'];
export const CLUSTERS: Cluster[] = ['trung-tam', 'ven-bmt', 'nam-serepok', 'tay-bac-buon-don', 'ho-lak', 'xa'];
export const SLOTS: Slot[] = ['sang', 'trua', 'chieu', 'toi'];
export const GOOD_FOR: GoodFor[] = [
  'mua-nang',
  'mua-mua',
  'binh-minh',
  'hoang-hon',
  'chup-anh',
  'it-di-bo',
  'mien-phi',
  'tre-em',
  'chay',
];
export const MEALS: Meal[] = ['sang', 'trua', 'chieu', 'toi', 'khuya'];
export const CULTURE_SECTION_IDS: CultureSectionId[] = [
  'nha-dai',
  'nguoi-mnong-ho-lak',
  'cong-chieng',
  'voi',
  'ca-phe',
  'nen-va-khong-nen',
];

/** Ngã Sáu, tượng đài Chiến thắng Buôn Ma Thuột (OSM relation 18478694). */
export const BMT_ORIGIN: { id: 'bmt'; name: string; lngLat: [number, number] } = {
  id: 'bmt',
  name: 'Ngã Sáu Buôn Ma Thuột',
  lngLat: [108.04466, 12.67981],
};
