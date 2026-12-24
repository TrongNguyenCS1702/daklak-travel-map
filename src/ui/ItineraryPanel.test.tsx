// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Place } from '../data/types';
import type { DayLength, Plan } from '../lib/itinerary';
import { emptyPlan } from '../lib/itinerary';
import ItineraryPanel from './ItineraryPanel';

const mk = (id: string, name: string, durationMin = 60): Place => ({
  id, name, category: 'thien-nhien', tier: 'goi-y', cluster: 'trung-tam', lngLat: [108, 12.6],
  durationMin, bestSlot: 'sang', why: 'w', tips: [], photos: [], sources: [], verifiedAt: '2026-12-01',
});
const places = [mk('a', 'Điểm A'), mk('b', 'Điểm B'), mk('c', 'Điểm C', 230), mk('d', 'Điểm D')];
const drive = () => 20;
const suggested: Record<DayLength, Plan> = {
  2: { ...emptyPlan(2), slots: { '1-sang': ['a'], '1-chieu': ['b', 'ghost-id'] } },
  2.5: emptyPlan(2.5),
  3: emptyPlan(3),
};

function Harness({ initial }: { initial: Plan }) {
  const [plan, setPlan] = useState(initial);
  return <ItineraryPanel plan={plan} places={places} onChange={setPlan} drive={drive} suggested={suggested} />;
}
afterEach(() => vi.restoreAllMocks());

describe('ItineraryPanel', () => {
  it('shows overloaded warning text "Buổi này hơi dày"', () => {
    const plan = { ...emptyPlan(2), slots: { '1-sang': ['c', 'a'] } };
    render(<Harness initial={plan} />);
    expect(screen.getByText('Buổi này hơi dày')).toBeInTheDocument();
  });
  it('does not warn for a light slot, and shows drive chips', () => {
    render(<Harness initial={{ ...emptyPlan(2), slots: { '1-sang': ['a', 'b'] } }} />);
    expect(screen.queryByText('Buổi này hơi dày')).toBeNull();
    expect(screen.getAllByText(/🚗 20'/).length).toBeGreaterThan(0);
  });
  it('switching to 2 days shows moved places under "Chưa xếp"', () => {
    render(<Harness initial={{ ...emptyPlan(3), slots: { '3-chieu': ['d'] } }} />);
    fireEvent.click(screen.getByRole('radio', { name: '2 ngày' }));
    const section = screen.getByRole('heading', { name: 'Chưa xếp' }).closest('section')!;
    expect(within(section).getByText('Điểm D')).toBeInTheDocument();
  });
  it('empty plan shows call to action and loads suggestion without confirm, dropping unknown ids', () => {
    render(<Harness initial={emptyPlan(2)} />);
    expect(screen.getByText(/Lịch trống/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Dùng lịch gợi ý' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByText('Điểm A')).toBeInTheDocument();
    expect(screen.getByText('Điểm B')).toBeInTheDocument();
  });
  it('"Dùng lịch gợi ý" asks for confirmation when plan not empty', () => {
    render(<Harness initial={{ ...emptyPlan(2), slots: { '1-toi': ['d'] } }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Dùng lịch gợi ý' }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByText('Điểm D')).toBeInTheDocument(); // chưa bị ghi đè
    fireEvent.click(screen.getByRole('button', { name: 'Giữ lịch của mình' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Dùng lịch gợi ý' }));
    fireEvent.click(screen.getByRole('button', { name: 'Thay bằng lịch gợi ý' }));
    expect(screen.queryByText('Điểm D')).toBeNull();
    expect(screen.getByText('Điểm A')).toBeInTheDocument();
  });
  it('share button falls back to clipboard when navigator.share missing', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<Harness initial={{ ...emptyPlan(2), slots: { '1-sang': ['a'] } }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Chia sẻ' }));
    expect(await screen.findByText(/Đã sao chép/)).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('#p='));
  });
  it('uses Web Share when available', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    render(<Harness initial={{ ...emptyPlan(2), slots: { '1-sang': ['a'] } }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Chia sẻ' }));
    await screen.findByText(/Đã mở chia sẻ/);
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: expect.stringContaining('#p=') }));
  });
  it('day route button shows omitted note when omitted > 0', () => {
    const many = Array.from({ length: 11 }, (_, i) => mk(`p${i}`, `Quán ${i}`, 10));
    const plan = { ...emptyPlan(2), slots: { '1-sang': many.map((p) => p.id) } };
    render(<ItineraryPanel plan={plan} places={many} onChange={() => {}} drive={drive} />);
    expect(screen.getByRole('link', { name: 'Mở lộ trình ngày 1 trong Google Maps' })).toBeInTheDocument();
    expect(screen.getByText(/2 điểm cuối của ngày 1/)).toBeInTheDocument();
  });
  it('accessible controls move a place down, to another slot, and remove it', () => {
    render(<Harness initial={{ ...emptyPlan(2), slots: { '1-sang': ['a', 'b'] } }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sắp xếp Điểm A' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chuyển Điểm A xuống' }));
    const names = screen.getAllByRole('button', { name: /^Điểm [AB]$/ }).map((b) => b.textContent);
    expect(names).toEqual(['Điểm B', 'Điểm A']);
    fireEvent.change(screen.getByRole('combobox', { name: 'Chuyển Điểm A tới buổi' }), { target: { value: '2-toi' } });
    expect(screen.getByRole('combobox', { name: 'Chuyển Điểm A tới buổi' })).toHaveValue('2-toi');
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ khỏi lịch' }));
    expect(screen.queryByRole('button', { name: 'Điểm A' })).toBeNull();
  });
});
