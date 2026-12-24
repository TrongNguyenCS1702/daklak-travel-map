// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyPlan, type Plan } from './lib/itinerary';
import { encodePlan } from './lib/shareCodec';
import { STORAGE_KEY, storePlan } from './lib/storage';

vi.mock('./map/MapView', () => ({
  default: ({ onFallback }: { onFallback: () => void }) => (
    <button type="button" onClick={onFallback}>
      bản đồ giả
    </button>
  ),
}));

import App from './App';

const mine: Plan = { ...emptyPlan(3), unscheduled: ['ho-lak'] };
const shared: Plan = { ...emptyPlan(2), slots: { ...emptyPlan(2).slots, '1-sang': ['dray-nur'] } };
const openLink = (hash: string) => window.history.replaceState(null, '', `/${hash}`);
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Plan | null;
const BANNER = 'Bạn đang xem lịch được gửi tới';

afterEach(() => {
  cleanup();
  localStorage.clear();
  openLink('');
});

describe('shared link', () => {
  it('does not overwrite my plan until I press "Dùng lịch này"', () => {
    storePlan(mine);
    openLink(`#p=${encodePlan(shared)}`);
    render(<App />);
    expect(screen.getByText(BANNER)).toBeInTheDocument();
    expect(stored()).toEqual(mine);
    fireEvent.click(screen.getByRole('button', { name: 'Dùng lịch này' }));
    expect(stored()?.slots['1-sang']).toEqual(['dray-nur']);
    expect(window.location.hash).toBe('');
    expect(screen.queryByText(BANNER)).not.toBeInTheDocument();
  });

  it('"Giữ lịch của mình" goes back to my plan and drops the hash', () => {
    storePlan(mine);
    openLink(`#p=${encodePlan(shared)}`);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Giữ lịch của mình' }));
    expect(stored()).toEqual(mine);
    expect(window.location.hash).toBe('');
    expect(screen.queryByText(BANNER)).not.toBeInTheDocument();
    expect(screen.getByText('1 điểm ▴')).toBeInTheDocument();
  });

  it('uses the link right away when I have no plan', () => {
    openLink(`#p=${encodePlan(shared)}`);
    render(<App />);
    expect(screen.queryByText(BANNER)).not.toBeInTheDocument();
    expect(stored()?.slots['1-sang']).toEqual(['dray-nur']);
    expect(window.location.hash).toBe('');
  });

  it('reports a broken link and keeps my plan', () => {
    storePlan(mine);
    openLink('#p=@@@');
    render(<App />);
    expect(screen.getByText('Link lịch trình bị thiếu hoặc hỏng')).toBeInTheDocument();
    expect(stored()).toEqual(mine);
    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo' }));
    expect(screen.queryByText('Link lịch trình bị thiếu hoặc hỏng')).not.toBeInTheDocument();
  });
});

describe('map fallback', () => {
  it('offers to load the map again', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'bản đồ giả' }));
    expect(screen.queryByRole('button', { name: 'bản đồ giả' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Thử tải lại bản đồ' }));
    expect(screen.getByRole('button', { name: 'bản đồ giả' })).toBeInTheDocument();
  });
});
