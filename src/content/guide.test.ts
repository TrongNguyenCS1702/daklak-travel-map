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
      'toi-bmt', 'di-lai', 'ngu-o-dau', 'an-gi', 'buoi-toi', 'thoi-tiet', 'chi-phi',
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
