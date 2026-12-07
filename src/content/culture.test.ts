import { describe, expect, it } from 'vitest';
import { CULTURE } from './culture';
import { CULTURE_SECTION_IDS } from '../data/types';

describe('culture guide content', () => {
  it('has six sections in spec order', () => {
    expect(CULTURE.map((s) => s.id)).toEqual(CULTURE_SECTION_IDS);
  });
  it('every section has a title, a body and at least one source', () => {
    for (const s of CULTURE) {
      expect(s.title.length, s.id).toBeGreaterThan(0);
      expect(s.body.length, s.id).toBeGreaterThan(100);
      expect(s.sources.length, s.id).toBeGreaterThanOrEqual(1);
    }
  });
  it('total body length fits about a 5 minute read (<= 6000 chars)', () => {
    const total = CULTURE.reduce((n, s) => n + s.body.length, 0);
    expect(total).toBeLessThanOrEqual(6000);
  });
});
