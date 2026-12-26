// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { emptyPlan, type Plan } from '../../lib/itinerary';
import { encodePlan } from '../../lib/shareCodec';
import { STORAGE_KEY, storePlan, TODAY_KEY } from '../../lib/storage';
import { preloadAreas } from '../areas/lazyAreas';

const map = vi.hoisted(() => ({ mounts: 0 }));
vi.mock('../../map/MapView', async () => {
  const { useEffect } = await import('react');
  return {
    default: () => {
      useEffect(() => void (map.mounts += 1), []);
      return <div>bản đồ giả</div>;
    },
  };
});

import App from '../../App';

const mine: Plan = { ...emptyPlan(2), startDate: '2027-01-16', slots: { ...emptyPlan(2).slots, '1-sang': ['dray-nur'] } };
const during = () => new Date(2027, 0, 16, 7, 0);
const before = () => new Date(2027, 0, 10, 7, 0);
const openAt = (hash: string) => window.history.replaceState(null, '', `/${hash}`);
const toggle = () => screen.queryByRole('group', { name: 'Hôm nay hoặc cả chuyến' });
const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

beforeAll(() => preloadAreas());
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  openAt('');
  map.mounts = 0;
});

describe('getting to the Hôm nay screen', () => {
  it('opens straight on it during the trip, without loading the map on a phone', () => {
    storePlan(mine);
    render(<App clock={during} />);
    expect(window.location.hash).toBe('#/lich-trinh/hom-nay');
    expect(pressed('Hôm nay')).toBe('true');
    expect(screen.getByRole('link', { name: 'Chỉ đường' })).toBeInTheDocument();
    expect(map.mounts).toBe(0);
  });

  it('follows an address that was given, and switches back and forth', () => {
    storePlan(mine);
    openAt('#/kham-pha');
    render(<App clock={during} />);
    expect(window.location.hash).toBe('#/kham-pha');
    fireEvent.click(screen.getByRole('link', { name: 'Lịch trình' }));
    expect(window.location.hash).toBe('#/lich-trinh/hom-nay');
    fireEvent.click(screen.getByRole('button', { name: 'Cả chuyến' }));
    expect(window.location.hash).toBe('#/lich-trinh');
    expect(screen.getByRole('heading', { name: 'Lịch trình' })).toBeInTheDocument();
    expect(pressed('Cả chuyến')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Hôm nay' }));
    expect(window.location.hash).toBe('#/lich-trinh/hom-nay');
  });

  it('a shared link wins over the trip', () => {
    storePlan(mine);
    openAt(`#p=${encodePlan({ ...mine, unscheduled: ['ho-lak'] })}`);
    render(<App clock={during} />);
    expect(window.location.hash.startsWith('#p=')).toBe(true);
    expect(screen.getByRole('button', { name: 'Dùng lịch này' })).toBeInTheDocument();
  });

  it.each([
    ['chưa đặt ngày đi', { ...mine, startDate: undefined }, during],
    ['đi xong rồi', mine, () => new Date(2027, 0, 25, 7, 0)],
  ])('the tab goes to the whole trip: %s', (_, plan, clock) => {
    storePlan(plan);
    openAt('#/kham-pha');
    render(<App clock={clock} />);
    fireEvent.click(screen.getByRole('link', { name: 'Lịch trình' }));
    expect(window.location.hash).toBe('#/lich-trinh');
    expect(screen.getByRole('heading', { name: 'Lịch trình' })).toBeInTheDocument();
  });

  it('outside the trip opens as before, with a preview button at the end of the plan', () => {
    storePlan(mine);
    render(<App clock={before} />);
    expect(window.location.hash).toBe('#/kham-pha');
    fireEvent.click(screen.getByRole('link', { name: 'Lịch trình' }));
    expect(window.location.hash).toBe('#/lich-trinh');
    expect(toggle()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Xem thử màn Hôm nay' }));
    expect(window.location.hash).toBe('#/lich-trinh/hom-nay');
    expect(screen.getByText('Chưa tới ngày đi.')).toBeInTheDocument();
  });
});

describe('leaving the screen and coming back', () => {
  const two: Plan = { ...mine, slots: { ...mine.slots, '1-sang': ['dray-nur', 'thac-dray-sap'] } };

  it('Back from a place detail puts the focus on the row it was opened from', async () => {
    storePlan(mine);
    render(<App clock={during} />);
    fireEvent.click(screen.getByRole('button', { name: 'Thác Dray Nur' }));
    expect(window.location.hash).toBe('#/kham-pha/dray-nur');
    window.history.back();
    await waitFor(() => expect(window.location.hash).toBe('#/lich-trinh/hom-nay'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Thác Dray Nur' })).toHaveFocus());
  });

  it('"Bỏ" changes the stored plan and "Hoàn tác" brings it back', () => {
    storePlan(two);
    // 23:00 thì thác đã đóng cửa: chắc chắn có nút bỏ.
    render(<App clock={() => new Date(2027, 0, 16, 23, 0)} />);
    const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as Plan;
    fireEvent.click(screen.getByRole('button', { name: 'Bạn đang ở chỗ khác?' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chưa đi đâu cả' }));
    fireEvent.click(screen.getByRole('button', { name: /^Bỏ / }));
    expect(stored().slots['1-sang']).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Hoàn tác' }));
    expect(stored().slots['1-sang']).toEqual(two.slots['1-sang']);
  });

  it('a shared plan writes nothing to my log', () => {
    openAt(`#p=${encodePlan(mine)}`);
    render(<App clock={during} />);
    fireEvent.click(screen.getByRole('button', { name: 'Hôm nay' }));
    expect(screen.queryByRole('button', { name: /^Đã / })).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'Chỉ đường' }));
    expect(localStorage.getItem(TODAY_KEY)).toBeNull();
  });
});
