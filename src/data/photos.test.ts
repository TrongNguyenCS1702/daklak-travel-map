import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GUIDE } from '../content/guide';
import { WITH_ALL_PHOTOS as PLACES } from './allPhotos';
import sizes from './photoSizes.json';

const photos = (id: string) => PLACES.find((p) => p.id === id)!.photos;

describe('photos', () => {
  it('every photo has a credit, a licence, a source link, a file and small versions', () => {
    for (const ph of [...PLACES.flatMap((p) => p.photos), ...GUIDE.flatMap((s) => s.photos ?? [])]) {
      expect(ph.credit && ph.license, ph.src).toBeTruthy();
      expect(ph.sourceUrl, ph.src).toMatch(/^https:\/\//);
      expect(existsSync(`public/${ph.src}`), ph.src).toBe(true);
    }
    for (const ph of PLACES.flatMap((p) => p.photos)) expect(Object.keys(sizes), ph.src).toContain(ph.src);
  });

  it('puts the approved better photos of Akô Dhông and Sắc Tứ first', () => {
    expect(photos('ako-dhong').map((p) => p.src)).toEqual([
      'photos/ako-dhong-2.webp',
      'photos/ako-dhong-3.webp',
      'photos/ako-dhong-1.webp',
    ]);
    expect(photos('chua-sac-tu')[0].src).toBe('photos/chua-sac-tu-2.webp');
  });

  it('gives the places that had no photo their approved ones', () => {
    for (const id of ['ho-ea-kao', 'nha-tho-chinh-toa', 'dinh-lac-giao']) expect(photos(id), id).toHaveLength(1);
    for (const id of ['chu-yang-lak', 'thac-dray-sap']) expect(photos(id), id).toHaveLength(2);
    expect(photos('ho-ea-kao')[0].credit).toBe('Nambian47, đã cắt');
  });

  it('marks dish photos at food places as not being the shop', () => {
    for (const id of ['bun-do-thu', 'bun-do-hong', 'bun-do-co-thuy', 'pho-kho-99', 'nem-nuong-thanh-loan']) {
      expect(photos(id).map((p) => p.illustrative), id).toEqual([true]);
    }
  });
});
