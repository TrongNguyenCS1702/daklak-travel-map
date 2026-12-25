import { describe, expect, it } from 'vitest';
import { GUIDE } from '../content/guide';
import { PLACES, VISIBLE_PLACES } from '../data/places';

/** Id đã có trước đợt nhập 26/12/2026: lịch và link cũ còn trỏ tới. */
const OLD_IDS = [
  'yok-don-voi', 'cau-treo-buon-don', 'mo-vua-voi', 'ho-lak', 'buon-jun', 'dray-nur', 'ako-dhong',
  'biet-dien-bao-dai-ho-lak', 'bao-tang-dak-lak', 'chua-sac-tu', 'nha-day-buon-ma-thuot', 'lang-ca-phe-trung-nguyen',
  'gia-long', 'ho-ea-kao', 'bao-tang-the-gioi-ca-phe', 'banh-uot-ba-tui', 'cho-dem-bmt', 'ca-te-quan',
  'antenna-glamping', 'com-camp', 'kbin-camp', 'lak-tented-camp', 'ma-thien', 'chu-yang-lak', 'bun-do-thu',
  'banh-uot-ban-me', 'bun-chia-co-cuc', 'ga-nuong-linh', 'soul-roastery', 'arul-coffee', 'aeroco-farm',
];
const items = GUIDE.flatMap((s) => s.blocks.flatMap((b) => ('items' in b ? b.items : [])));

describe('data rules', () => {
  it('keeps every id that old plans and links use', () => {
    const ids = new Set(PLACES.map((p) => p.id));
    expect(OLD_IDS.filter((id) => !ids.has(id))).toEqual([]);
  });

  it('suggests at most 14 places, none of them doubtful or only roughly located', () => {
    const top = VISIBLE_PLACES.filter((p) => p.tier === 'goi-y');
    expect(top.length).toBeLessThanOrEqual(14);
    expect(top.filter((p) => p.unverified || p.coordPrecision === 'xa').map((p) => p.id)).toEqual([]);
  });

  it('has a source behind every price', () => {
    for (const p of PLACES.filter((x) => x.priceFrom !== undefined || x.ticket)) {
      expect(p.sources.length, p.id).toBeGreaterThan(0);
      expect(p.verifiedAt, p.id).toMatch(/^2026-/);
    }
    // Câu giá trong Cẩm nang cũng phải chỉ ra nguồn.
    expect(items.filter((i) => i.price && !i.sourceIds?.length).map((i) => i.label)).toEqual([]);
  });

  it('lists none of the three suspended waterfalls as a place', () => {
    expect(PLACES.filter((p) => /krông kmar|dray k|thu[ỷủ] tiên|thủy tiên/i.test(p.name)).map((p) => p.id)).toEqual([]);
  });

  it('keeps a readable hours line next to every machine-readable one', () => {
    for (const p of PLACES.filter((x) => x.open)) expect(p.hours, p.id).toBeTruthy();
  });

  it('asks for permission from the lake forest board at Chư Yang Lak and keeps it out of the way', () => {
    const p = PLACES.find((x) => x.id === 'chu-yang-lak')!;
    expect(p).toMatchObject({ tier: 'lan-sau', coordPrecision: 'xa', unverified: true });
    expect(p.tips.join(' ')).toMatch(/Ban quản lý rừng hồ Lắk/);
  });
});
