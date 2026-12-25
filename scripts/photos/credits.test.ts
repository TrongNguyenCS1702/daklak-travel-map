import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { keepDerived } from './credits.mjs';

describe('credit list after fetching photos again', () => {
  it('keeps the entry of the preview image made from a photo', () => {
    const og = { src: 'og.jpg', credit: 'Doron', license: 'CC BY-SA 3.0', sourceUrl: 'x' };
    const fresh = { 'ho-lak': { src: 'photos/ho-lak-1.webp' } };
    expect(keepDerived({ 'og.jpg': og, 'bo-di': {} }, fresh)).toEqual({ ...fresh, 'og.jpg': og });
    expect(keepDerived({}, fresh)).toEqual(fresh);
  });
});

describe('preview image', () => {
  it('uses only colours of the light theme', () => {
    const tokens = readFileSync('src/ui/tokens.css', 'utf8').toUpperCase();
    const used = readFileSync('scripts/photos/make-og.mjs', 'utf8').match(/#[0-9A-Fa-f]{6}/g)!;
    expect(used.length).toBeGreaterThan(3);
    for (const colour of used) expect(tokens, colour).toContain(colour.toUpperCase());
  });
});
