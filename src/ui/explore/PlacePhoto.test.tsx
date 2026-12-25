// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { existsSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { WITH_ALL_PHOTOS } from '../../data/allPhotos';
import { PLACES } from '../../data/places';
import { photoSrcSet } from '../../lib/photoSrc';
import PlacePhoto from './PlacePhoto';

const lake = PLACES.find((p) => p.id === 'ho-lak')!;
const img = () => document.querySelector('img')!;

afterEach(cleanup);

describe('small photos', () => {
  it('exist on disk for every place photo, with their real widths', () => {
    for (const photo of WITH_ALL_PHOTOS.flatMap((p) => p.photos)) {
      const set = photoSrcSet(photo.src)!;
      expect(set, photo.src).toMatch(/-480\.webp \d+w, \S+-960\.webp \d+w$/);
      for (const part of set.split(', ')) expect(existsSync(`public/${part.split(' ')[0]}`), part).toBe(true);
    }
    // Ảnh gốc hẹp hơn 960 thì không được khai quá bề rộng thật.
    expect(photoSrcSet('photos/ho-lak-2.webp')).toBe('photos/small/ho-lak-2-480.webp 480w, photos/small/ho-lak-2-960.webp 856w');
  });

  it('has no srcset for a photo without small versions', () => {
    expect(photoSrcSet('photos/khac.webp')).toBeUndefined();
  });

  it('offers them with sizes, keeps the original as fallback and loads lazily', () => {
    render(<PlacePhoto place={lake} variant="card" />);
    expect(img().getAttribute('srcset')).toBe(photoSrcSet(lake.photos[0].src));
    expect(img().getAttribute('sizes')).toBeTruthy();
    expect(img().getAttribute('src')).toBe(lake.photos[0].src);
    expect(img()).toHaveAttribute('width', '290');
    expect(img()).toHaveAttribute('height', '174');
    expect(img()).toHaveAttribute('loading', 'lazy');
  });

  it('loads at once when it is one of the first on screen, and takes its own size', () => {
    render(<PlacePhoto place={lake} variant="card" eager sizes="58px" />);
    expect(img()).toHaveAttribute('loading', 'eager');
    expect(img()).toHaveAttribute('fetchpriority', 'high');
    expect(img()).toHaveAttribute('sizes', '58px');
  });
});

describe('drawing instead of a photo', () => {
  const bare = { ...PLACES.find((p) => p.id === 'bun-do-thu')!, photos: [] };

  it('is decorative on a card and keeps the words on the detail page', () => {
    render(<PlacePhoto place={bare} variant="card" />);
    const drawing = document.querySelector('.anh--thay svg')!;
    expect(drawing.getAttribute('aria-hidden')).toBe('true');
    expect(drawing.querySelector('use')!.getAttribute('href')).toBe('#hinh-mam-an');
    expect(document.body.textContent).toBe('');
    cleanup();
    render(<PlacePhoto place={bare} variant="hero" />);
    expect(document.body.textContent).toBe('Hình vẽ minh hoạ. Chưa có ảnh');
  });
});
