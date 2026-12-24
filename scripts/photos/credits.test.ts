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
