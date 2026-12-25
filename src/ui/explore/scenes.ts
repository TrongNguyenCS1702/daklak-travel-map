/** Hình vẽ nào thay cho ảnh của một điểm: theo điểm trước, không có thì theo loại. Hình nằm ở scenes.svg. */
import type { Category, Place } from '../../data/types';

export const SCENES = ['thac', 'ho', 'nha-dai', 'ca-phe', 'mam-an', 'leu', 'dinh-nui', 'pho'] as const;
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
};

const BY_CATEGORY: Record<Category, Scene> = {
  'thien-nhien': 'dinh-nui',
  'buon-lang': 'nha-dai',
  'an-uong': 'mam-an',
  'ca-phe': 'ca-phe',
  'luu-tru': 'leu',
};

export const sceneOf = (place: Pick<Place, 'id' | 'category'>): Scene => BY_PLACE[place.id] ?? BY_CATEGORY[place.category];
