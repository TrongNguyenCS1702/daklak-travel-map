import { PLACES } from '../data/places';
import type { CultureSectionId, Photo } from '../data/types';
import { CULTURE } from './culture';
import raw from './guide.json';
import { validateGuide } from './validateGuide';

export interface GuideSource {
  id: string;
  title: string;
  url: string;
  publishedAt?: string;
}
export interface GuideItem {
  label: string;
  detail?: string;
  sourceIds?: string[];
  placeIds?: string[];
  address?: string;
  /** Câu giá, giữ nguyên con số của nguồn. */
  price?: string;
  /** Số gọi được, hiện thành link gọi (kể cả đầu 1900). */
  phones?: string[];
  site?: { name: string; url: string };
  /** Ngày xem (yyyy-mm-dd) khi khác `GUIDE_VERIFIED_AT`. */
  checkedAt?: string;
}
export type GuideBlock =
  | { type: 'facts' | 'list' | 'checklist' | 'warning'; title: string; intro?: string; items: GuideItem[] }
  | { type: 'text'; title: string; text: string; sourceIds?: string[] }
  /** Bài văn hoá: markdown ngắn như trong culture.ts (đoạn văn, "- ", **đậm**). */
  | { type: 'markdown'; title: string; text: string };

export interface GuideSection {
  id: string;
  group: 'thuc-te' | 'van-hoa';
  title: string;
  summary: string;
  blocks: GuideBlock[];
  sources: GuideSource[];
  photos?: Photo[];
}

export const GUIDE_VERIFIED_AT: string = raw.verifiedAt;

const CULTURE_SUMMARIES: Record<CultureSectionId, string> = {
  'nha-dai': 'Ngôi nhà dài và gia đình theo họ mẹ.',
  'nguoi-mnong-ho-lak': "Đời sống bên hồ của người M'Nông và chiếc thuyền độc mộc.",
  'cong-chieng': 'Tiếng chiêng trong đời sống buôn làng.',
  voi: 'Ngắm voi từ xa thay vì ngồi lên lưng voi.',
  'ca-phe': 'Thủ phủ cà phê và nhịp mùa trong năm.',
  'nen-va-khong-nen': 'Vài phép lịch sự khi ghé buôn.',
};
const culturePhotos: Partial<Record<CultureSectionId, Photo[]>> = raw.culturePhotos;

const cultureSections: GuideSection[] = CULTURE.map((c) => ({
  id: c.id,
  group: 'van-hoa',
  title: c.title,
  summary: CULTURE_SUMMARIES[c.id],
  blocks: [{ type: 'markdown', title: '', text: c.body }],
  sources: c.sources.map((url, i) => ({ id: `${c.id}-${i + 1}`, title: new URL(url).hostname.replace(/^www\./, ''), url })),
  photos: culturePhotos[c.id],
}));

export const GUIDE: GuideSection[] = [...(raw.sections as GuideSection[]), ...cultureSections];

const errors = validateGuide(GUIDE, PLACES);
if (errors.length) throw new Error(`Cẩm nang không hợp lệ:\n${errors.join('\n')}`);
