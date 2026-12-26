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
/** Danh sách gập sẵn: mở ra rồi mới thấy. */
const open = async () => fireEvent.click(await screen.findByRole('button', { name: /^Nguồn \(\d+\)$/ }));
const load = async () => (await import('./PlaceSources')).default;

describe('the sources on a place page', () => {
  it('arrive with the detail data, one link each', async () => {
    const PlaceSources = await load();
    render(<PlaceSources place={place} />);
    const toggle = await screen.findByRole('button', { name: `Nguồn (${details['ho-lak'].sources.length})` });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link')).toBeNull();
    await open();
    const links = await screen.findAllByRole('link');
    expect(links.map((a) => a.getAttribute('href')).sort()).toEqual([...details['ho-lak'].sources].sort());
  });

  it('fold two pages of one site into one entry that opens to each page', async () => {
    const PlaceSources = await load();
    const sources = ['https://a.vn/en/q-a', 'https://www.b.vn/x', 'https://a.vn/', 'https://c.vn/y'];
    render(<PlaceSources place={{ ...place, sources }} />);
    const summary = screen.getByText('a.vn (2 trang)');
    expect(summary.tagName).toBe('SUMMARY');
    expect([...summary.parentElement!.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['q-a', 'https://a.vn/en/q-a'],
      ['trang chủ', 'https://a.vn/'],
    ]);
    expect([...document.querySelectorAll('.ct__nguon > li > a')].map((a) => a.textContent)).toEqual(['b.vn', 'c.vn']);
    expect(screen.queryByText('a.vn')).toBeNull();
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
    await open();
    expect(document.activeElement).not.toBe(document.body);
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
