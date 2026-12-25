import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/ui/tokens.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const block = (selector: string): Record<string, string> => {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
};
const light = block(':root');
const themes = { sáng: light, tối: { ...light, ...block(":root[data-nen='toi']") } };

const channel = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Bảng ở mục 4 của docs/design/2026-12-26-dot-2.md: chữ trên nền. */
const TEXT = `
muc/giay muc/suong muc-2/giay muc-2/suong muc-2/xanh-nhat muc/xanh-nhat
xanh/giay xanh/suong xanh/luu-y xanh/canh-bao-nhat xanh/xanh-nhat xanh/xanh-nhat-re giay/xanh giay/xanh-re
tat-chu/tat-nen tat-chu/giay tren-dam/dat tren-dam/dat-chon dat-chu/dat cum-chu/cum-nen
muc/luu-y muc/canh-bao-nhat canh-bao/giay canh-bao/canh-bao-nhat
tren-dam/n1 tren-dam/n2 tren-nghe/n3 muc/n1-nhat muc/n2-nhat muc/n3-nhat
muc-2/n1-nhat muc-2/n2-nhat muc-2/n3-nhat`;
/** Viền và icon. */
const SHAPES = `
vien/giay vien/suong xanh/giay chi-1/vai chi-2/vai chi-3/vai n1/giay n2/giay
loai-thien-nhien/giay loai-buon-lang/giay loai-an-uong/giay loai-ca-phe/giay loai-luu-tru/giay`;

const pairs = (list: string, need: number) => list.trim().split(/\s+/).map((pair) => [pair, need] as const);

describe.each(Object.entries(themes))('contrast, %s', (_, tokens) => {
  it.each([...pairs(TEXT, 4.5), ...pairs(SHAPES, 3)])('%s reaches %s', (pair, need) => {
    const [fg, bg] = pair.split('/').map((name) => {
      expect(tokens[name], `--${name} trong cặp ${pair}`).toMatch(/^#[0-9A-Fa-f]{6}$/);
      return tokens[name];
    });
    expect(ratio(fg, bg), `cặp ${pair}`).toBeGreaterThanOrEqual(need);
  });
});
