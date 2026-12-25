/**
 * Đóng gói đường vẽ cho gọn mà không bỏ điểm nào: hàng nghìn cặp điểm đi chung vài trăm đoạn đường, nên
 * mỗi đoạn chỉ lưu một lần, một đường là dãy số đoạn, và dãy con lặp lại được đặt tên bằng một "luật".
 * Dùng cả lúc build (scripts/build-route-lines.ts) lẫn lúc chạy.
 */
import { decodeLine, encodeLine } from './polyline.ts';

type LngLat = [number, number];

export interface PackedRoutes {
  /** Id các điểm, xếp theo chữ cái. */
  ids: string[];
  /** Các đoạn đường, mỗi đoạn một chuỗi encoded polyline. */
  chains: string[];
  /** 4 ký tự một luật: hai ký hiệu liền nhau. Ký hiệu dưới 2 × số đoạn là một đoạn (lẻ là đi ngược). */
  rules: string;
  /** Mỗi cặp (ids[i], ids[j]) với i < j một chuỗi ký hiệu, theo thứ tự hàng; rỗng là không có đường. */
  lines: string[];
}

/** 90 ký tự in được, bỏ `"` và `\` để JSON không phải thoát. Mỗi ký hiệu 2 ký tự. */
const DIGITS = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter((c) => c !== '\\').slice(0, 90).join('');
const BASE = DIGITS.length;
const LIMIT = BASE * BASE;

const write = (n: number) => DIGITS[Math.floor(n / BASE)] + DIGITS[n % BASE];
const read = (text: string) => {
  const out: number[] = [];
  for (let i = 0; i < text.length; i += 2) out.push(DIGITS.indexOf(text[i]) * BASE + DIGITS.indexOf(text[i + 1]));
  return out;
};
const pairIndex = (i: number, j: number, n: number) => i * n - (i * (i + 1)) / 2 + j - i - 1;
const name = (p: LngLat) => `${p[0].toFixed(5)},${p[1].toFixed(5)}`;

/** Cắt mọi đường tại ngã rẽ, đầu mút và chỗ quay đầu; đoạn giữa hai chỗ cắt là dùng chung được. */
function cut(paths: LngLat[][]): { chains: string[][]; sequences: number[][] } {
  const named = paths.map((path) => {
    const points = path.map(name).filter((p, i, all) => p !== all[i - 1]);
    // Hai điểm chung một chỗ: vẫn là một đường (dài 0), không phải "không có đường".
    return points.length === 1 ? [points[0], points[0]] : points;
  });
  const next = new Map<string, Set<string>>();
  const join = (a: string, b: string) => next.get(a)?.add(b) ?? next.set(a, new Set([b]));
  const breaks = new Set<string>();
  for (const path of named) {
    breaks.add(path[0]).add(path[path.length - 1]);
    for (let i = 1; i < path.length; i++) {
      join(path[i - 1], path[i]);
      join(path[i], path[i - 1]);
      if (path[i + 1] === path[i - 1]) breaks.add(path[i]);
    }
  }
  for (const [point, around] of next) if (around.size !== 2) breaks.add(point);

  const chains: string[][] = [];
  const known = new Map<string, number>();
  const sequences = named.map((path) => {
    const symbols: number[] = [];
    let start = 0;
    for (let i = 1; i < path.length; i++) {
      if (!breaks.has(path[i])) continue;
      const part = path.slice(start, i + 1);
      const forward = part.join(';');
      const backward = [...part].reverse().join(';');
      const flipped = backward < forward;
      const key = flipped ? backward : forward;
      let id = known.get(key);
      if (id === undefined) {
        id = chains.push(key.split(';')) - 1;
        known.set(key, id);
      }
      symbols.push(id * 2 + (flipped ? 1 : 0));
      start = i;
    }
    return symbols;
  });
  return { chains, sequences };
}

/** Re-Pair: thay cặp ký hiệu liền nhau hay gặp nhất bằng một luật, tới khi không còn lợi. */
function compress(sequences: number[][], first: number): [number, number][] {
  const rules: [number, number][] = [];
  while (first + rules.length < LIMIT) {
    const count = new Map<number, number>();
    for (const s of sequences) {
      for (let i = 1; i < s.length; i++) {
        const key = s[i - 1] * LIMIT + s[i];
        count.set(key, (count.get(key) ?? 0) + 1);
      }
    }
    let best = 0;
    let times = 2; // một luật tốn 4 ký tự, mỗi lần dùng bớt 2: từ 3 lần mới lời
    for (const [key, n] of count) if (n > times) [best, times] = [key, n];
    if (times === 2) break;
    const a = Math.floor(best / LIMIT);
    const b = best % LIMIT;
    const symbol = first + rules.push([a, b]) - 1;
    for (const s of sequences) {
      let to = 0;
      for (let i = 0; i < s.length; i++, to++) {
        if (s[i] === a && s[i + 1] === b) {
          s[to] = symbol;
          i++;
        } else s[to] = s[i];
      }
      s.length = to;
    }
  }
  return rules;
}

/** `lines`: khoá `a|b` (a đứng trước b theo chữ cái), điểm đi từ a tới b. */
export function packRoutes(lines: Record<string, LngLat[]>): PackedRoutes {
  const keys = Object.keys(lines).sort();
  const ids = [...new Set(keys.flatMap((k) => k.split('|')))].sort();
  const { chains, sequences } = cut(keys.map((k) => lines[k]));
  if (chains.length * 2 > LIMIT) throw new Error(`${chains.length} đoạn đường, quá sức 2 ký tự một ký hiệu`);
  const rules = compress(sequences, chains.length * 2);
  const packed: string[] = Array<string>((ids.length * (ids.length - 1)) / 2).fill('');
  keys.forEach((key, k) => {
    const [a, b] = key.split('|');
    packed[pairIndex(ids.indexOf(a), ids.indexOf(b), ids.length)] = sequences[k].map(write).join('');
  });
  return {
    ids,
    chains: chains.map((c) => encodeLine(c.map((p) => p.split(',').map(Number) as LngLat))),
    rules: rules.flat().map(write).join(''),
    lines: packed,
  };
}

/** Hàm tra đường từ `from` tới `to`; chỉ giải mã đoạn nào dùng tới. */
export function routeLookup(data: PackedRoutes): (from: string, to: string) => LngLat[] | undefined {
  const at = new Map(data.ids.map((id, i) => [id, i]));
  const rules = read(data.rules);
  const terminals = data.chains.length * 2;
  const decoded = new Map<number, LngLat[]>();
  const chain = (i: number) => decoded.get(i) ?? decoded.set(i, decodeLine(data.chains[i])).get(i)!;

  return (from, to) => {
    const a = at.get(from);
    const b = at.get(to);
    if (a === undefined || b === undefined || a === b) return undefined;
    const code = data.lines[pairIndex(Math.min(a, b), Math.max(a, b), data.ids.length)];
    if (!code) return undefined;
    const out: LngLat[] = [];
    const expand = (symbol: number) => {
      if (symbol >= terminals) {
        const r = (symbol - terminals) * 2;
        expand(rules[r]);
        expand(rules[r + 1]);
        return;
      }
      const points = chain(symbol >> 1);
      const ordered = symbol & 1 ? [...points].reverse() : points;
      // Điểm đầu đoạn sau trùng điểm cuối đoạn trước.
      for (let i = out.length ? 1 : 0; i < ordered.length; i++) out.push(ordered[i]);
    };
    read(code).forEach(expand);
    if (a > b) out.reverse();
    return out;
  };
}
