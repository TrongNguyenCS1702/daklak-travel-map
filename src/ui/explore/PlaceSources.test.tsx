// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import details from '../../data/placeDetails.json';
import { PLACES } from '../../data/places';

afterEach(() => {
  cleanup();
  vi.resetModules();
  vi.doUnmock('../../data/placeDetails.json');
  vi.doUnmock('../../data/videos.json');
});

const place = PLACES.find((p) => p.id === 'ho-lak')!;
const load = async () => (await import('./PlaceSources')).default;

describe('the sources on a place page', () => {
  it('arrive with the detail data, one link each', async () => {
    const PlaceSources = await load();
    render(<PlaceSources place={place} />);
    const links = await screen.findAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual(details['ho-lak'].sources);
  });

  it('say so and offer a retry when the file does not load', async () => {
    let fail = true;
    vi.doMock('../../data/placeDetails.json', () => {
      if (fail) throw new Error('offline');
      return { default: details };
    });
    const PlaceSources = await load();
    render(<PlaceSources place={place} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa tải được nguồn');
    fail = false;
    vi.resetModules();
    vi.doUnmock('../../data/placeDetails.json');
    const retry = screen.getByRole('button', { name: 'Thử lại' });
    retry.focus();
    fireEvent.click(retry);
    // Nút vừa bấm biến mất: tiêu điểm phải ở tiêu đề của khối, không rơi về body.
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Nguồn' }));
    expect(await screen.findAllByRole('link')).toHaveLength(details['ho-lak'].sources.length);
  });

  it('are fetched along with the other areas, before a place is opened', async () => {
    const asked: string[] = [];
    vi.doMock('../../data/placeDetails.json', () => {
      asked.push('chi tiết');
      return { default: details };
    });
    vi.doMock('../../data/videos.json', () => {
      asked.push('video');
      return { default: {} };
    });
    const { preloadAreas } = await import('../areas/lazyAreas');
    await preloadAreas();
    expect(asked.sort()).toEqual(['chi tiết', 'video']);
  });
});
