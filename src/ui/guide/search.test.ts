import { describe, expect, it } from 'vitest';
import type { GuideSection } from '../../content/guide';
import { findRanges, searchGuide } from './search';

const section = (id: string, over: Partial<GuideSection> = {}): GuideSection => ({
  id,
  group: 'thuc-te',
  title: `Mục ${id}`,
  summary: 'Tóm tắt.',
  blocks: [],
  sources: [],
  ...over,
});
const data = [
  section('di-lai', {
    title: 'Đi lại trong vùng',
    blocks: [{ type: 'facts', title: 'Xăng dầu', items: [{ label: 'Dầu diesel', detail: 'Giá đổi theo kỳ.' }] }],
  }),
  section('nha-dai', {
    summary: 'Ngôi nhà dài.',
    blocks: [{ type: 'markdown', title: '', text: 'Người Ê Đê theo **chế độ mẫu hệ**:\n- Con mang họ mẹ.' }],
  }),
  section('mua', { blocks: [{ type: 'text', title: 'Lưu ý', text: 'Mua ở cửa hàng có nhãn mác.' }] }),
];
const ids = (q: string) => searchGuide(data, q).map((r) => r.section.id);

describe('searchGuide', () => {
  it('returns every section, without a line, for an empty query', () => {
    expect(searchGuide(data, '  ')).toEqual(data.map((s) => ({ section: s, line: null })));
  });

  it('ignores diacritics and matches titles, summaries and item text', () => {
    expect(ids('di lai')).toEqual(['di-lai']);
    expect(ids('NGOI NHA')).toEqual(['nha-dai']);
    expect(ids('diesel')).toEqual(['di-lai']);
    expect(ids('nhan mac')).toEqual(['mua']);
  });

  it('gives the matching line, without markdown marks', () => {
    expect(searchGuide(data, 'gia doi')[0].line).toBe('Dầu diesel: Giá đổi theo kỳ.');
    expect(searchGuide(data, 'mau he')[0].line).toBe('Người Ê Đê theo chế độ mẫu hệ:');
    expect(searchGuide(data, 'ho me')[0].line).toBe('Con mang họ mẹ.');
  });

  it('needs every word on the same line', () => {
    expect(ids('diesel nhan')).toEqual([]);
  });

  it('counts the section title together with each line', () => {
    const [hit] = searchGuide(data, 'đi lại diesel');
    expect(hit.section.id).toBe('di-lai');
    expect(hit.line).toBe('Dầu diesel: Giá đổi theo kỳ.');
    expect(ids('mục mua nhãn')).toEqual(['mua']);
  });

  it('shows no extra line when only the title or summary matches', () => {
    expect(searchGuide(data, 'vung')[0].line).toBeNull();
  });

  it('cuts a long line around the match', () => {
    const long = section('dai', {
      blocks: [{ type: 'text', title: '', text: `${'đầu '.repeat(60)}thuyền độc mộc ${'cuối '.repeat(60)}` }],
    });
    const { line } = searchGuide([long], 'doc moc')[0];
    expect(line).toContain('độc mộc');
    expect(line!.length).toBeLessThan(150);
    expect(line!.startsWith('…')).toBe(true);
    expect(line!.endsWith('…')).toBe(true);
  });

  it('finds the ranges to highlight in the original text', () => {
    const text = 'Đi lại, đi xa';
    expect(findRanges(text, 'di').map(([a, b]) => text.slice(a, b))).toEqual(['Đi', 'đi']);
  });
});
