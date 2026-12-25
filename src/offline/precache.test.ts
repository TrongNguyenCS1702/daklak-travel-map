import { describe, expect, it } from 'vitest';
import { laterPhotos, precacheList, swSource } from '../../scripts/precache';

const files = [
  'index.html', 'favicon.svg', 'og.jpg', 'og.credit.txt', 'sw.js',
  'assets/index-a.js', 'assets/index-a.css', 'assets/GuideArea-b.js', 'assets/routeLines-c.js',
  'assets/placeDetails-g.js', 'assets/wide-h.js',
  'assets/maplibre-gl-d.js', 'assets/maplibre-gl-d.css', 'assets/maplibre-gl-worker-e.mjs',
  'assets/font-f.woff2', 'assets/font-f.woff',
  'photos/ho-lak-1.webp', 'photos/small/ho-lak-1-480.webp', 'photos/small/ho-lak-1-960.webp',
];

describe('precache list', () => {
  it('has what the four areas need and leaves MapLibre and big photos out', () => {
    expect(precacheList(files)).toEqual([
      './', 'assets/GuideArea-b.js', 'assets/font-f.woff2', 'assets/index-a.css', 'assets/index-a.js',
      // Phần tách ra tải sau (cẩm nang, nguồn của điểm) cũng phải nằm sẵn trên máy.
      'assets/placeDetails-g.js',
      'assets/routeLines-c.js', 'assets/wide-h.js', 'favicon.svg', 'photos/small/ho-lak-1-480.webp',
    ]);
  });

  it('keeps only the first small photo of each place; later ones load when opened', () => {
    const places = [{ photos: [{ src: 'photos/a-1.webp' }] }, { photos: [{ src: 'photos/b-1.webp' }] }];
    // Ảnh b-1 cũng là ảnh thứ hai của a, và topic là ảnh Cẩm nang: hai ảnh này vẫn giữ.
    const details = { a: { photos: [{ src: 'photos/a-2.webp' }, { src: 'photos/b-1.webp' }, { src: 'photos/topic.webp' }] }, b: {} };
    const guide = { sections: [{ photos: [{ src: 'photos/topic.webp' }] }] };
    const skip = laterPhotos(places, details, guide);
    expect(skip).toEqual(['photos/small/a-2-480.webp']);
    const small = ['a-1', 'a-2', 'b-1', 'topic'].map((n) => `photos/small/${n}-480.webp`);
    expect(precacheList(small, skip)).toEqual(['photos/small/a-1-480.webp', 'photos/small/b-1-480.webp', 'photos/small/topic-480.webp']);
  });

  it('writes the list and build name in front of the worker', () => {
    const out = swSource('// worker', { build: 'abc', entry: 'assets/index-a.js', files: ['./'] });
    expect(out).toBe('self.__CONFIG = {"build":"abc","entry":"assets/index-a.js","files":["./"]};\n// worker');
  });
});
