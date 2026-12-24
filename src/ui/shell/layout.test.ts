// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COLUMNS_QUERY, readLayout, SHORT_QUERY } from './layout';

/** matchMedia giả theo cỡ màn: đủ cho min-width, max-height, `and` và dấu phẩy. */
const screenOf = (width: number, height: number) =>
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.split(',').some((part) =>
      [...part.matchAll(/\((min-width|max-height): (\d+)px\)/g)].every(([, f, n]) => (f === 'min-width' ? width >= +n : height <= +n)),
    ),
  }));

afterEach(() => vi.unstubAllGlobals());

describe('layout', () => {
  it.each([
    [360, 800, 'tam'],
    [390, 844, 'tam'],
    [568, 320, 'tam'],
    [768, 1024, 'tam'],
    [844, 390, 'ngang'],
    [600, 500, 'ngang'],
    [600, 501, 'tam'],
    [900, 700, 'cot'],
    [1440, 900, 'cot'],
  ])('%i x %i is %s', (w, h, layout) => {
    screenOf(w, h);
    expect(readLayout()).toBe(layout);
  });

  it('keeps the short screens inside the columns query', () => {
    expect(COLUMNS_QUERY).toContain(SHORT_QUERY);
  });

  it('is the only place that knows the breakpoint: no layout CSS asks for 900px by itself', () => {
    const src = join(__dirname, '../..');
    const own = ['styles.css', ...['map', 'ui/shell', 'ui/explore', 'ui/plan'].flatMap((d) => readdirSync(join(src, d)).filter((f) => f.endsWith('.css')).map((f) => `${d}/${f}`))];
    for (const file of own) expect(readFileSync(join(src, file), 'utf8'), file).not.toMatch(/(min|max)-width:\s*(899|900)px/);
  });
});
