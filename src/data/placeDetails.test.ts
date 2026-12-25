import { describe, expect, it } from 'vitest';
import { PLACES } from './places';
import details from './placeDetails.json';

describe('the detail-only data of places', () => {
  const byId = details as Record<string, { sources: string[] }>;

  it('has at least one https source for every place, and nothing for places that do not exist', () => {
    expect(Object.keys(byId).sort()).toEqual(PLACES.map((p) => p.id).sort());
    for (const [id, { sources }] of Object.entries(byId)) {
      expect(sources.length, id).toBeGreaterThan(0);
      for (const url of sources) expect(url, id).toMatch(/^https:\/\//);
    }
  });

  it('is not repeated in places.json, which everyone downloads', () => {
    expect(PLACES.filter((p) => p.sources).map((p) => p.id)).toEqual([]);
  });
});
