import { describe, expect, it } from 'vitest';
import { PLACES } from './places';
import { validatePlaces } from './validatePlaces';
import { WITH_ALL_PHOTOS } from './allPhotos';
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

  it('holds the second and later photos: places.json only carries the one the card shows', () => {
    expect(PLACES.filter((p) => p.photos.length > 1).map((p) => p.id)).toEqual([]);
    expect(WITH_ALL_PHOTOS.find((p) => p.id === 'ako-dhong')!.photos).toHaveLength(3);
    const checked = validatePlaces(WITH_ALL_PHOTOS);
    expect(checked.ok ? [] : checked.errors).toEqual([]);
  });

  it('is not repeated in places.json, which everyone downloads', () => {
    expect(PLACES.filter((p) => p.sources).map((p) => p.id)).toEqual([]);
  });
});
