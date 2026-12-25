import { describe, expect, it } from 'vitest';
import { GUIDE } from '../content/guide';
import details from '../data/placeDetails.json';
import { PLACES, VISIBLE_PLACES } from '../data/places';
import { CLUSTERS } from '../data/types';
import { DEFAULT_PLANS } from './defaultPlans';
import { driveMinutes } from './driveTime';
import { activeSlotKeys } from './itinerary';
import { openDuring } from './openHours';
import { slotTimeline } from './timeline';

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
      expect(details[p.id as keyof typeof details].sources.length, p.id).toBeGreaterThan(0);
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

describe('eating on the way', () => {
  const lunch = VISIBLE_PLACES.filter((p) => p.meals?.includes('trua') && p.category !== 'ca-phe');

  // Cụm 'xa' là các điểm đi riêng, nghiên cứu chưa có quán gần đó.
  it.each(CLUSTERS.filter((c) => c !== 'xa'))('has somewhere to eat lunch around %s', (cluster) => {
    expect(lunch.filter((p) => p.cluster === cluster).length).toBeGreaterThan(0);
  });

  it('puts a noon stop at an eating place on every full day of the suggested plans', () => {
    for (const plan of Object.values(DEFAULT_PLANS)) {
      for (const key of activeSlotKeys(plan.days).filter((k) => k.endsWith('-trua'))) {
        const entries = slotTimeline(plan, key, PLACES, driveMinutes);
        expect(entries.length, `${plan.days} ${key}`).toBe(1);
        const [e] = entries;
        const place = PLACES.find((p) => p.id === e.id)!;
        expect(lunch, e.id).toContain(place);
        expect(place.category, e.id).toBe('an-uong');
        expect(place.unverified, e.id).toBeUndefined();
        expect(place.coordPrecision, e.id).not.toBe('xa');
        // Có giờ và đang mở suốt lúc ăn, ngày nào trong tuần cũng vậy.
        expect(openDuring(place, null, e.arriveMin, e.leaveMin), `${plan.days} ${e.id} ${e.arriveMin}`).toBe(true);
      }
    }
  });
});

describe('the suggested plans', () => {
  // Người chưa gọi thì không qua được: đừng xếp sẵn chỗ phải hẹn thuyền mới tới.
  it('never send anyone to a place that needs a boat arranged by phone', () => {
    const boat = new Set(PLACES.filter((p) => p.board).map((p) => p.id));
    expect([...boat].sort()).toEqual(['lak-tented-camp', 'y-lak-restaurant']);
    for (const plan of Object.values(DEFAULT_PLANS))
      for (const id of Object.values(plan.slots).flat()) expect(boat, `${plan.days}`).not.toContain(id);
  });

  it('eat at Lak Leo, on the lake, on the second day', () => {
    for (const plan of Object.values(DEFAULT_PLANS)) expect(plan.slots['2-trua'], `${plan.days}`).toEqual(['lak-leo']);
  });
});

describe('drive times between close places', () => {
  /** Gần nhau trên bản đồ mà đường bộ phải đi vòng: ghi lý do thì mới được. */
  const DETOURS: Record<string, string> = {
    'dray-nur|thac-dray-sap': 'Cầu sang Dray Sáp bị lũ cuốn tháng 11/2025, phải vòng qua cầu khác.',
    'gia-long|thac-dray-sap': 'Hai thác ở hai bờ sông, đường bộ phải vòng.',
  };

  it('are short, unless a written reason says why not', () => {
    const km = (a: [number, number], b: [number, number]) => Math.hypot((a[0] - b[0]) * 108.5, (a[1] - b[1]) * 111);
    const long = PLACES.flatMap((a, i) =>
      PLACES.slice(i + 1)
        .filter((b) => km(a.lngLat, b.lngLat) < 3 && driveMinutes(a.id, b.id) > 25)
        .map((b) => [a.id, b.id].sort().join('|')),
    );
    expect(long.sort()).toEqual(Object.keys(DETOURS).sort());
  });
});

describe('single-source facts', () => {
  it.each([
    ['toi-bmt', 'Bay thẳng từ đâu'],
    ['an-toan', 'Tiền mặt, ATM'],
    ['buoi-toi', 'Đường sách cà phê'],
    ['mua-gi-ve', 'Cà phê Buôn Ma Thuột'],
    ['mua-gi-ve', 'Mật ong hoa cà phê'],
    ['mua-gi-ve', 'Măng khô'],
    ['mua-gi-ve', 'Thổ cẩm dệt tay'],
    ['mua-gi-ve', 'Rượu cần'],
    ['mua-gi-ve', 'Bò một nắng muối kiến vàng'],
    ['di-lai', 'Gọi xe qua ứng dụng'],
  ])('says so once in %s: %s', (section, label) => {
    const item = GUIDE.find((s) => s.id === section)!
      .blocks.flatMap((b) => ('items' in b ? b.items : []))
      .find((i) => i.label === label)!;
    expect(item.detail?.match(/một nguồn/gi)).toHaveLength(1);
  });
});
