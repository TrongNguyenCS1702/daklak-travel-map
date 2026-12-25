/** Hình vẽ nào thay cho ảnh của một điểm: theo điểm trước, không có thì theo loại. Hình nằm ở scenes.svg. */
import type { Category, Place } from '../../data/types';

export const SCENES = ['thac', 'ho', 'nha-dai', 'ca-phe', 'mam-an', 'leu', 'dinh-nui', 'pho',
  'ga-nuong', 'lau', 'banh-uot', 'nem-cuon', 'mam-ede', 'quan-vuon', 'giuong-phong'] as const;
export type Scene = (typeof SCENES)[number];

const BY_PLACE: Record<string, Scene> = {
  'dray-nur': 'thac',
  'gia-long': 'thac',
  'ho-lak': 'ho',
  'ho-ea-kao': 'ho',
  'bao-tang-dak-lak': 'pho',
  'chua-sac-tu': 'pho',
  'nha-day-buon-ma-thuot': 'pho',
  'biet-dien-bao-dai-ho-lak': 'pho',
  'cho-dem-bmt': 'pho',
  'antenna-glamping': 'leu',
  // Khách sạn, homestay, nhà khách có giường phòng; lều chỉ cho chỗ cắm trại.
  'ks-buon-ma-thuot': 'giuong-phong',
  'ks-sai-gon-ban-me': 'giuong-phong',
  'muong-thanh-luxury-bmt': 'giuong-phong',
  'tru-by-hilton-bmt': 'giuong-phong',
  'ks-hai-ba-trung': 'giuong-phong',
  'ks-dam-san': 'giuong-phong',
  'ks-bach-ma': 'giuong-phong',
  'don-ganh-homestay': 'giuong-phong',
  'zan-homestay': 'giuong-phong',
  'lak-resort': 'giuong-phong',
  'nha-khach-yok-don': 'giuong-phong',
  'ga-nuong-linh': 'ga-nuong',
  'nha-hang-san-si': 'ga-nuong',
  'ca-te-quan': 'lau',
  'ca-lang-phuong-dung': 'lau',
  'thai-tri-ho-lak': 'lau',
  'lak-leo': 'lau',
  'quan-son-phuong': 'lau',
  'banh-uot-ba-tui': 'banh-uot',
  'banh-uot-ban-me': 'banh-uot',
  'nem-nuong-thanh-loan': 'nem-cuon',
  'mnga-tang-bi': 'mam-ede',
  'quan-le-na': 'mam-ede',
  'pai-rlam': 'mam-ede',
  'y-lak-restaurant': 'mam-ede',
  'house-of-lens': 'quan-vuon',
  'soul-roastery': 'quan-vuon',
};

const BY_CATEGORY: Record<Category, Scene> = {
  'thien-nhien': 'dinh-nui',
  'buon-lang': 'nha-dai',
  'an-uong': 'mam-an',
  'ca-phe': 'ca-phe',
  'luu-tru': 'leu',
};

export const sceneOf = (place: Pick<Place, 'id' | 'category'>): Scene => BY_PLACE[place.id] ?? BY_CATEGORY[place.category];
