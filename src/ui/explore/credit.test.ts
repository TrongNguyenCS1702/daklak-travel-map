import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('the photo credit on a card', () => {
  const css = readFileSync('src/ui/explore/explore.css', 'utf8');
  const rule = /\.the__gc > span \{([^}]*)\}/.exec(css)![1];

  it('is one small line that does not stretch across the photo', () => {
    expect(rule).toMatch(/white-space: nowrap/);
    // Chỉ tên tác giả được cắt, tên giấy phép luôn đủ.
    expect(css).toMatch(/\.the__gc > span > span:first-child \{[^}]*text-overflow: ellipsis/);
    expect(css).toMatch(/\.the__gc > span > span:last-child \{ flex: none; \}/);
    expect(rule).toMatch(/flex: 0 1 auto/);
    expect(rule).not.toMatch(/display: none|visibility/);
  });

  it('stays readable on a white photo', () => {
    const [r, g, b, a] = /background: rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/.exec(rule)!.slice(1).map(Number);
    const lum = [r, g, b]
      .map((c) => (c * a + 255 * (1 - a)) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
    expect(1.05 / (lum + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
});
