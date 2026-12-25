// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import details from '../../data/placeDetails.json';
import { PLACES } from '../../data/places';

afterEach(() => {
  cleanup();
  vi.resetModules();
  vi.doUnmock('../../data/placeDetails.json');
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
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findAllByRole('link')).toHaveLength(details['ho-lak'].sources.length);
  });
});
