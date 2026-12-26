// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PLACES } from '../../data/places';

afterEach(() => {
  cleanup();
  vi.resetModules();
  vi.doUnmock('../../data/placeDetails.json');
});

const place = PLACES.find((p) => p.id === 'ho-lak')!;

async function show(checkin?: { spots: string[]; light?: string; fee?: string }) {
  vi.doMock('../../data/placeDetails.json', () => ({ default: { 'ho-lak': { sources: ['https://a.vn/'], checkin } } }));
  const PlaceFacts = (await import('./PlaceFacts')).default;
  render(<PlaceFacts place={place} plan={{ days: 2, slots: {}, unscheduled: [] } as never} known={[place]} drive={() => 0} onOpenCulture={() => {}} onOpenPlace={() => {}} />);
  await screen.findByRole('button', { name: 'Nguồn (1)' });
}

describe('the "Góc chụp" block', () => {
  it('lists the spots, the good light and the fee', async () => {
    await show({ spots: ['Bến thuyền nhìn ra núi'], light: 'khoảng 17:00', fee: 'miễn phí' });
    expect(screen.getByRole('heading', { name: 'Góc chụp' })).toBeInTheDocument();
    expect(screen.getByText('Bến thuyền nhìn ra núi')).toBeInTheDocument();
    expect(screen.getByText('Giờ nắng đẹp: khoảng 17:00')).toBeInTheDocument();
    expect(screen.getByText('Phí: miễn phí')).toBeInTheDocument();
  });

  it('says only what is known', async () => {
    await show({ spots: ['Cầu gỗ'] });
    expect(screen.queryByText(/Giờ nắng đẹp|^Phí:/)).toBeNull();
  });

  it('is absent for a place without it', async () => {
    await show();
    expect(screen.queryByRole('heading', { name: 'Góc chụp' })).toBeNull();
  });
});
