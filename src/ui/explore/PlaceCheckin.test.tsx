// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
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
  const { PhotoSpots } = await import('./PlaceFacts');
  render(<PhotoSpots id="ho-lak" />);
  // Dữ liệu chi tiết tải sau.
  const { loadPlaceDetails } = await import('./placeDetails');
  await act(() => loadPlaceDetails());
}

describe('the "Góc chụp" block', () => {
  it('lists the spots, the good light and the fee', async () => {
    await show({ spots: ['Bến thuyền nhìn ra núi'], light: 'khoảng 17:00', fee: 'miễn phí' });
    expect(screen.getByRole('heading', { name: 'Góc chụp' })).toBeInTheDocument();
    expect(screen.getByText('Bến thuyền nhìn ra núi')).toBeInTheDocument();
    // Giờ nắng ngắn đã có ở hàng tóm tắt đầu trang: không nhắc lại.
    expect(screen.queryByText(/Giờ nắng đẹp/)).toBeNull();
    expect(screen.getByText('Phí: miễn phí')).toBeInTheDocument();
  });

  it('gives the whole sentence on light when the summary had to cut it', async () => {
    await show({ spots: ['Cầu gỗ'], light: 'ban ngày; tối có đèn' });
    expect(screen.getByText('Giờ nắng đẹp: ban ngày; tối có đèn')).toBeInTheDocument();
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
