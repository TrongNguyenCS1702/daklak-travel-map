import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PLACES } from '../data/places';
import { CULTURE_SECTION_IDS } from '../data/types';
import { CULTURE } from './culture';
import { GUIDE } from './guide';
import raw from './guide.json';
import { validateGuide } from './validateGuide';

const text = JSON.stringify(GUIDE);
const exists = (src: string) => existsSync(`public/${src}`);

describe('guide data', () => {
  it('passes validation, photo files included', () => {
    expect(validateGuide(raw.sections, PLACES, exists)).toEqual([]);
    expect(validateGuide(GUIDE, PLACES, exists)).toEqual([]);
  });

  it('has the practical sections, the evenings and then the culture sections', () => {
    expect(GUIDE.map((s) => s.id)).toEqual([
      'hoi-nhanh', 'toi-bmt', 'di-lai', 'ngu-o-dau', 'an-gi', 'buoi-toi', 'thoi-tiet', 'chi-phi',
      'do-mang-theo', 'dat-truoc', 'an-toan', 'mua-gi-ve', ...CULTURE_SECTION_IDS,
    ]);
    for (const c of CULTURE) {
      const s = GUIDE.find((x) => x.id === c.id)!;
      expect(s.group).toBe('van-hoa');
      expect(s.blocks).toEqual([{ type: 'markdown', title: '', text: c.body }]);
      expect(s.sources.map((x) => x.url)).toEqual(c.sources);
    }
  });

  it('drops the unreliable hospital site, unsourced numbers and outdated advice', () => {
    for (const gone of [/thienhanhhospital/, /Thiện Hạnh/, /trước 20:00/, /80\.000đ\/thuyền/, /150\.000đ\/thuyền/, /8h-17h/])
      expect(text).not.toMatch(gone);
  });

  it('lists 114 for fire and rescue, with a source', () => {
    const safety = GUIDE.find((s) => s.id === 'an-toan')!;
    const item = safety.blocks.flatMap((b) => ('items' in b ? b.items : [])).find((i) => i.label.startsWith('114'))!;
    expect(item.label).toMatch(/cứu hỏa/);
    expect(item.sourceIds?.length).toBeGreaterThan(0);
  });

  it('says costs may be old, cites both car rental pages and dates the fee sheet', () => {
    const costs = GUIDE.find((s) => s.id === 'chi-phi')!;
    expect(costs.summary).toMatch(/đã cũ/);
    const items = costs.blocks.flatMap((b) => ('items' in b ? b.items : []));
    expect(items.find((i) => i.label === 'Thuê ô tô tự lái')!.sourceIds).toEqual(['thue-bmt', 'touring-oto']);
    expect(items.find((i) => i.label.startsWith('Bảo tàng Đắk Lắk'))!.detail).toMatch(/2019/);
    expect(text).toMatch(/Sêrêpốk/);
    expect(text).not.toMatch(/Sêrêpôk/);
    expect(text).toMatch(/nối dài/);
  });

  it('carries the second round of checks', () => {
    for (const kept of [/0866 526 439/, /Anh Hưng/, /buôn Jun/, /bị lũ .*cuốn/, /Arul House/, /nếu có/])
      expect(text).toMatch(kept);
  });
});

describe('places to stay, getting there, lunch and January', () => {
  const section = (id: string) => GUIDE.find((s) => s.id === id)!;
  const items = (id: string) => section(id).blocks.flatMap((b) => ('items' in b ? b.items : []));
  const named = (id: string, label: string) => items(id).find((i) => i.label.includes(label))!;

  it('lets people compare places to stay by area and price, cheapest first', () => {
    const places = items('ngu-o-dau').filter((i) => i.address);
    expect(places.map((i) => i.label)).toEqual([
      'Đòn Gánh Homestay', 'Khách sạn Buôn Ma Thuột', 'Khách sạn Sài Gòn - Ban Mê', 'Mường Thanh Luxury Buôn Ma Thuột',
      'Tru by Hilton Buon Ma Thuot City Centre', 'Khách sạn Hai Bà Trưng', 'Khách sạn Đam San', 'Khách sạn Bạch Mã',
      'Zan Homestay', 'Happy Homestay', 'Dakruco Hotel', 'Lak Tented Camp', 'Lak Resort (Daklaktourist)',
      'Nhà khách Vườn quốc gia Yok Đôn',
    ]);
    for (const p of places) {
      expect(p.price, p.label).toBeTruthy();
      expect(p.sourceIds?.length, p.label).toBeGreaterThan(0);
      expect(p.checkedAt, p.label).toMatch(/^2026-12-2[56]$/);
    }
    for (const name of ['Tru by', 'Hai Bà Trưng', 'Đam San', 'Bạch Mã', 'Zan', 'Happy', 'Dakruco', 'Lak Resort'])
      expect(named('ngu-o-dau', name).price, name).not.toMatch(/\d/);
    expect(section('ngu-o-dau').blocks.map((b) => b.title)).toEqual([
      'Trong thành phố', 'Ven thành phố (homestay, cắm trại)', 'Hồ Lắk', 'Buôn Đôn, cạnh rừng Yok Đôn', 'Mức giá một đêm',
    ]);
    expect(text).not.toMatch(/085 566 5554|300\.000-1\.200\.000/);
  });

  it('keeps only places to sleep behind the buttons there', () => {
    const ids = items('ngu-o-dau').flatMap((i) => i.placeIds ?? []);
    expect(ids.length).toBeGreaterThan(10);
    for (const id of ids) expect(PLACES.find((p) => p.id === id)!.category, id).toBe('luu-tru');
  });

  it('has the renamed airline, the bus firms and no old fare next to the new one', () => {
    expect(named('toi-bmt', 'Bay thẳng').detail).toMatch(/VietPhoenixAir.*Vietravel Airlines.*Đà Nẵng có đường bay thẳng/);
    expect(named('toi-bmt', 'Long Vân').phones).toEqual(['1900 25 25 47']);
    expect(named('toi-bmt', 'Tiến Oanh').phones).toEqual(['1900 6084']);
    expect(named('toi-bmt', 'Kumho').phones).toEqual(['1900 6065']);
    expect(JSON.stringify(section('toi-bmt'))).not.toMatch(/200\.000-400\.000|320\.000-450\.000/);
  });

  it('answers quick questions first, short and sourced', () => {
    expect(GUIDE[0].id).toBe('hoi-nhanh');
    const faq = items('hoi-nhanh');
    expect(faq.length).toBe(16);
    for (const q of faq) {
      expect(q.label).toMatch(/\?$/);
      expect(q.detail, q.label).toBeTruthy();
      expect(q.sourceIds?.length, q.label).toBeGreaterThan(0);
    }
    expect(named('di-lai', 'Không còn buýt đi hồ Lắk').detail).toMatch(/đã ngừng/);
  });

  it('lists lunch stops on the way and the boat price', () => {
    const lunch = section('an-gi').blocks.find((b) => b.title === 'Ăn trưa trên đường')!;
    expect('items' in lunch && lunch.items).toHaveLength(9);
    expect('intro' in lunch && lunch.intro).toMatch(/gọi trước/);
    // Số của quán Pai R'Lăm chỉ thấy trên trang tổng hợp nên đã bỏ.
    expect(named('an-gi', "Pai R'Lăm").phones).toBeUndefined();
    expect(named('di-lai', 'Thuyền độc mộc').detail).toMatch(/150\.000đ một thuyền cho 2 khách.*30 phút.*chưa xác minh/);
  });

  it('warns about January 2027 once, without the unverified facts', () => {
    const jan = JSON.stringify(section('thoi-tiet'));
    for (const kept of [/6\/2\/2027/, /Ea Knuếc/, /6\/3\/2027/]) expect(jan).toMatch(kept);
    expect(jan.match(/Ea Knuếc/g)).toHaveLength(1);
    for (const gone of [/3\.050\.000/, /700\.000đ một đêm/]) expect(text).not.toMatch(gone);
  });
});
