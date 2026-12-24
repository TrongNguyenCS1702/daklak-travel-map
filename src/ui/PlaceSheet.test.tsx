// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Place } from '../data/types';
import PlaceSheet from './PlaceSheet';
import PlaceList from './PlaceList';
import FilterBar from './FilterBar';
import { durationLabel } from '../lib/format';

const base: Place = {
  id: 'fx-thac',
  name: 'Thác Mẫu',
  category: 'thien-nhien',
  tier: 'goi-y',
  cluster: 'nam-serepok',
  lngLat: [107.95, 12.5],
  durationMin: 120,
  bestSlot: 'sang',
  why: 'Thác rộng, nghe tiếng nước từ xa.',
  tips: ['Mang giày bám tốt'],
  photos: [{ src: 'photos/fx-1.webp', credit: 'Người Chụp', license: 'CC BY-SA 4.0', sourceUrl: 'https://commons.wikimedia.org/x' }],
  sources: ['https://example.org'],
  verifiedAt: '2026-12-01',
};
const drive = () => 35;
const noop = () => {};

describe('PlaceSheet', () => {
  it('shows drive time from BMT and duration label', () => {
    render(<PlaceSheet place={base} onClose={noop} onAdd={noop} inPlan={false} drive={drive} />);
    expect(screen.getByText(/~35' từ BMT/)).toBeInTheDocument();
    expect(screen.getByText(/~2 giờ/)).toBeInTheDocument();
  });
  it('duration label rules', () => {
    expect(durationLabel(45)).toBe('~45 phút');
    expect(durationLabel(90)).toBe('~1,5 giờ');
    expect(durationLabel(180)).toBe('nửa buổi');
    expect(durationLabel(359)).toBe('nửa buổi');
    expect(durationLabel(360)).toBe('cả ngày');
  });
  it('hides ticket row when ticket undefined, shows it when set', () => {
    const { rerender } = render(<PlaceSheet place={base} onClose={noop} onAdd={noop} inPlan={false} drive={drive} />);
    expect(screen.queryByText(/🎟/)).toBeNull();
    rerender(<PlaceSheet place={{ ...base, ticket: '~40k' }} onClose={noop} onAdd={noop} inPlan={false} drive={drive} />);
    expect(screen.getByText(/~40k/)).toBeInTheDocument();
  });
  it('shows photo credit with license link', () => {
    render(<PlaceSheet place={base} onClose={noop} onAdd={noop} inPlan={false} drive={drive} />);
    expect(screen.getByText(/Người Chụp/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'CC BY-SA 4.0' })).toHaveAttribute('href', 'https://commons.wikimedia.org/x');
    expect(screen.getByRole('img', { name: /ảnh 1/ })).toHaveAttribute('src', 'photos/fx-1.webp');
  });
  it('shows a placeholder when there are no photos', () => {
    render(<PlaceSheet place={{ ...base, photos: [] }} onClose={noop} onAdd={noop} inPlan={false} drive={drive} />);
    expect(screen.getByRole('img', { name: /Chưa có ảnh/ })).toBeInTheDocument();
  });
  it('add button shows "Đã có trong lịch" when inPlan', () => {
    const onAdd = vi.fn();
    const { rerender } = render(<PlaceSheet place={base} onClose={noop} onAdd={onAdd} inPlan={false} drive={drive} />);
    fireEvent.click(screen.getByRole('button', { name: /Thêm vào lịch/ }));
    expect(onAdd).toHaveBeenCalledWith(base);
    rerender(<PlaceSheet place={base} onClose={noop} onAdd={onAdd} inPlan drive={drive} />);
    expect(screen.getByRole('button', { name: 'Đã có trong lịch' })).toBeDisabled();
  });
  it('culture link rendered only when cultureSection set', () => {
    const open = vi.fn();
    const { rerender } = render(<PlaceSheet place={base} onClose={noop} onAdd={noop} inPlan={false} drive={drive} onOpenCulture={open} />);
    expect(screen.queryByText(/Đọc về/)).toBeNull();
    rerender(<PlaceSheet place={{ ...base, cultureSection: 'nha-dai' }} onClose={noop} onAdd={noop} inPlan={false} drive={drive} onOpenCulture={open} />);
    fireEvent.click(screen.getByText(/Đọc về/));
    expect(open).toHaveBeenCalledWith('nha-dai');
  });
  it('shows januaryNote and a Google Maps link', () => {
    render(<PlaceSheet place={{ ...base, januaryNote: 'Ít nước' }} onClose={noop} onAdd={noop} inPlan={false} drive={drive} />);
    expect(screen.getByText(/Ít nước/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Google Maps/ })).toHaveAttribute('href', expect.stringContaining('12.5,107.95'));
  });
});

describe('PlaceList / FilterBar', () => {
  it('lists places and selects on click', () => {
    const onSelect = vi.fn();
    render(<PlaceList places={[base]} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('button', { name: /Thác Mẫu/ }));
    expect(onSelect).toHaveBeenCalledWith('fx-thac');
  });
  it('filter bar changes category and opens culture', () => {
    const onChange = vi.fn();
    const onCulture = vi.fn();
    render(<FilterBar value="all" onChange={onChange} onOpenCulture={onCulture} />);
    fireEvent.click(screen.getByRole('button', { name: 'Buôn làng' }));
    expect(onChange).toHaveBeenCalledWith('buon-lang');
    fireEvent.click(screen.getByRole('button', { name: /Văn hóa/ }));
    expect(onCulture).toHaveBeenCalled();
  });
});
