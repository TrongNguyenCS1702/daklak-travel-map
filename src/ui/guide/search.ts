/** Tìm trong cẩm nang, bỏ dấu: một mục khớp khi tiêu đề cùng một dòng của nó chứa đủ mọi từ. */
import type { GuideBlock, GuideSection } from '../../content/guide';
import { normalizeVi } from '../../lib/search';

export interface GuideMatch {
  section: GuideSection;
  /** Dòng trong bài khớp câu tìm; null khi chỉ tiêu đề hoặc tóm tắt khớp (đã hiện sẵn). */
  line: string | null;
}

const WINDOW = 120;
const words = (q: string) => normalizeVi(q).split(/\s+/).filter(Boolean);
const plain = (line: string) => line.replace(/\*\*/g, '').replace(/^\s*- /, '').trim();

function blockLines(block: GuideBlock): string[] {
  const body =
    block.type === 'text' || block.type === 'markdown'
      ? block.text.split('\n').map(plain)
      : block.items.map((i) => {
          const rest = [i.address, i.price, i.detail].filter(Boolean).join(' ');
          return rest ? `${i.label}: ${rest}` : i.label;
        });
  // Tên khối đứng cuối: một dòng trong bài trả lời rõ hơn cái tiêu đề.
  const intro = 'intro' in block ? block.intro : undefined;
  return [...body, intro ?? '', block.title].filter(Boolean);
}

/** Các đoạn [đầu, cuối) của `text` cần tô đậm. Bỏ dấu không đổi độ dài chuỗi dạng NFC. */
export function findRanges(text: string, query: string): [number, number][] {
  const flat = normalizeVi(text.normalize('NFC'));
  const found: [number, number][] = [];
  for (const word of words(query))
    for (let at = flat.indexOf(word); at >= 0; at = flat.indexOf(word, at + word.length))
      found.push([at, at + word.length]);
  found.sort((a, b) => a[0] - b[0]);
  return found.reduce<[number, number][]>((out, [from, to]) => {
    const last = out[out.length - 1];
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else out.push([from, to]);
    return out;
  }, []);
}

/** Dòng dài thì cắt một khúc quanh chỗ khớp, cắt ở ranh giới từ. */
function snippet(line: string, query: string): string {
  const text = line.normalize('NFC');
  if (text.length <= WINDOW + 20) return text;
  const hit = findRanges(text, query)[0]?.[0] ?? 0;
  const start = Math.max(0, Math.min(hit - 40, text.length - WINDOW));
  const from = start === 0 ? 0 : text.indexOf(' ', start) + 1;
  const end = from + WINDOW;
  const to = end >= text.length ? text.length : text.lastIndexOf(' ', end);
  return `${from > 0 ? '…' : ''}${text.slice(from, to)}${to < text.length ? '…' : ''}`;
}

export function searchGuide(sections: GuideSection[], query: string): GuideMatch[] {
  const wanted = words(query);
  if (!wanted.length) return sections.map((section) => ({ section, line: null }));
  const has = (text: string) => {
    const flat = normalizeVi(text);
    return wanted.every((w) => flat.includes(w));
  };
  return sections.flatMap<GuideMatch>((section) => {
    const lines = section.blocks.flatMap(blockLines);
    const own = lines.find(has);
    if (own) return [{ section, line: snippet(own, query) }];
    if (has(section.title) || has(section.summary)) return [{ section, line: null }];
    const joined = lines.find((line) => has(`${section.title} ${line}`));
    return joined ? [{ section, line: snippet(joined, query) }] : [];
  });
}
