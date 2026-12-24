// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PLACES } from './data/places';
import { emptyPlan, type Plan } from './lib/itinerary';
import { encodePlan } from './lib/shareCodec';
import { STORAGE_KEY, storePlan } from './lib/storage';

const map = vi.hoisted(() => ({ mounts: 0, props: null as any }));
vi.mock('./map/MapView', async () => {
  const { useEffect } = await import('react');
  return {
    default: (props: any) => {
      const { onFallback, selectedId } = props;
      map.props = props;
      useEffect(() => {
        map.mounts += 1;
      }, []);
      return (
        <button type="button" onClick={onFallback} data-selected={selectedId ?? ''}>
          bản đồ giả
        </button>
      );
    },
  };
});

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
  map.mounts = 0;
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
    expect(window.location.hash).toBe('#/lich-trinh');
    expect(screen.queryByText(BANNER)).not.toBeInTheDocument();
  });

  it('"Giữ lịch của mình" goes back to my plan and drops the hash', () => {
    storePlan(mine);
    openLink(`#p=${encodePlan(shared)}`);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Giữ lịch của mình' }));
    expect(stored()).toEqual(mine);
    expect(window.location.hash).toBe('#/lich-trinh');
    expect(screen.queryByText(BANNER)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Lịch trình' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Hồ Lắk/ })).toBeInTheDocument();
  });

  it('uses the link right away when I have no plan', () => {
    openLink(`#p=${encodePlan(shared)}`);
    render(<App />);
    expect(screen.queryByText(BANNER)).not.toBeInTheDocument();
    expect(stored()?.slots['1-sang']).toEqual(['dray-nur']);
    expect(window.location.hash).toBe('#/lich-trinh');
  });

  it('keeps buttons out of the live region', () => {
    storePlan(mine);
    openLink(`#p=${encodePlan(shared)}`);
    render(<App />);
    const live = screen.getByText(BANNER).closest('[role="status"]')!;
    expect(live.querySelector('button')).toBeNull();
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
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại bản đồ' }));
    expect(screen.getByRole('button', { name: 'bản đồ giả' })).toBeInTheDocument();
  });
});

describe('hidden places', () => {
  it.each(['cho-dem-bmt', 'banh-uot-ba-tui', 'khong-co'])('a link to %s falls back to the list', (id) => {
    openLink(`#/kham-pha/${id}`);
    render(<App />);
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm vào lịch' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'bản đồ giả' })).toHaveAttribute('data-selected', '');
    expect(window.location.hash).toBe('#/kham-pha');
  });
});

describe('shell', () => {
  const tab = (name: string) => screen.getByRole('link', { name });
  const fakeMap = () => screen.getByRole('button', { name: 'bản đồ giả' });

  it('has four areas and creates the map only once', () => {
    render(<App />);
    expect(window.location.hash).toBe('#/kham-pha');
    for (const [name, hash] of [
      ['Lịch trình', '#/lich-trinh'],
      ['Cẩm nang', '#/cam-nang'],
      ['Chuẩn bị', '#/chuan-bi'],
      ['Khám phá', '#/kham-pha'],
    ]) {
      fireEvent.click(tab(name));
      expect(window.location.hash).toBe(hash);
      expect(tab(name)).toHaveAttribute('aria-current', 'page');
      expect(fakeMap()).toBeInTheDocument();
    }
    expect(map.mounts).toBe(1);
  });

  it('opens a place from the list, and its close button returns to the list', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^Hồ Lắk/ }));
    expect(window.location.hash).toBe('#/kham-pha/ho-lak');
    expect(fakeMap()).toHaveAttribute('data-selected', 'ho-lak');
    fireEvent.click(screen.getByRole('button', { name: 'Quay lại danh sách' }));
    await waitFor(() => expect(screen.queryByRole('article')).not.toBeInTheDocument());
    expect(window.location.hash).toBe('#/kham-pha');
  });

  it('adding a place says where it went, in a region that was already there', () => {
    render(<App />);
    const regions = screen.getAllByRole('status');
    fireEvent.click(screen.getByRole('button', { name: /^Hồ Lắk/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào lịch' }));
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào Ngày 1, buổi sáng' }));
    const msg = screen.getByText('Đã thêm vào Ngày 1, buổi sáng.');
    expect(regions).toContain(msg.closest('[role="status"]'));
    expect(stored()?.slots['1-sang']).toEqual(['ho-lak']);
  });

  it('keeps the search text when moving between areas', () => {
    render(<App />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ho lak' } });
    fireEvent.click(tab('Lịch trình'));
    fireEvent.click(tab('Khám phá'));
    expect(screen.getByRole('searchbox')).toHaveValue('ho lak');
  });

  it('opens the guide as a page, at the section in the address', () => {
    openLink('#/cam-nang/voi');
    render(<App />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('article', { current: true })).toHaveAttribute('data-section', 'voi');
  });
});

describe('map wiring', () => {
  const ids = () => map.props.places.map((p: { id: string }) => p.id);
  const hidden = PLACES.filter((p) => p.hidden).map((p) => p.id);
  const chipFor = (name: string) => screen.getByRole('button', { name });
  const wide = (desktop: boolean) =>
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: desktop && q.includes('900'), addEventListener() {}, removeEventListener() {} }));
  const listed = () => [...document.querySelectorAll('.the')].map((el) => (el as HTMLElement).dataset.id);
  afterEach(() => vi.unstubAllGlobals());

  it('keeps the open place on the map even when the filter excludes it, never hidden ones', () => {
    openLink('#/kham-pha/ho-lak');
    render(<App />);
    fireEvent.click(chipFor('Cà phê'));
    expect(ids()).toContain('ho-lak');
    expect(ids()).not.toContain('dray-nur');
    expect(ids().filter((id: string) => hidden.includes(id))).toEqual([]);
  });

  it('gives the plan every visible place whatever the explore filter', async () => {
    render(<App />);
    fireEvent.click(chipFor('Cà phê'));
    fireEvent.click(screen.getByRole('link', { name: 'Lịch trình' }));
    await waitFor(() => expect(map.props.mode).toBe('lich-trinh'));
    expect(ids()).toContain('dray-nur');
    expect(ids().filter((id: string) => hidden.includes(id))).toEqual([]);
  });

  it('shows just the tapped cluster, with a chip that removes it', () => {
    render(<App />);
    const all = listed().length;
    act(() => map.props.onOpenCluster(['ako-dhong', 'bao-tang-dak-lak']));
    expect(listed().sort()).toEqual(['ako-dhong', 'bao-tang-dak-lak']);
    expect(ids().length).toBeGreaterThan(2);
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ lọc: 2 điểm quanh Buôn Ma Thuột' }));
    expect(listed()).toHaveLength(all);
  });

  it.each([
    ['typing', () => fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ho' } })],
    ['a category', () => fireEvent.click(chipFor('Cà phê'))],
  ])('drops the cluster chip on %s', (_, change) => {
    render(<App />);
    act(() => map.props.onOpenCluster(['ako-dhong', 'bao-tang-dak-lak']));
    change();
    expect(screen.queryByRole('button', { name: /^Bỏ lọc:/ })).toBeNull();
  });

  it('closes an open place to show the cluster list', async () => {
    openLink('#/kham-pha/ho-lak');
    render(<App />);
    act(() => map.props.onOpenCluster(['ako-dhong', 'bao-tang-dak-lak']));
    await waitFor(() => expect(map.props.selectedId).toBeNull());
    expect(listed()).toHaveLength(2);
  });

  it('lifts the pin of a hovered card and marks the card of a hovered pin, on a PC', () => {
    wide(true);
    render(<App />);
    const card = () => document.querySelector('[data-id="ho-lak"]')!;
    fireEvent.mouseEnter(card());
    expect(map.props.hoveredId).toBe('ho-lak');
    fireEvent.mouseLeave(card());
    act(() => map.props.onHover('ho-lak'));
    expect(card().classList.contains('the--chon')).toBe(true);
  });

  it('pans to the resting card only after a real swipe', () => {
    vi.useFakeTimers();
    wide(false);
    render(<App />);
    expect(map.props.hoveredId).toBeNull();
    const strip = document.querySelector('.kp__dai')!;
    fireEvent.scroll(strip);
    act(() => void vi.advanceTimersByTime(200));
    expect(map.props.focusedId).toBeNull();
    fireEvent.touchMove(strip);
    fireEvent.scroll(strip);
    act(() => void vi.advanceTimersByTime(200));
    expect(map.props.focusedId).toBeTruthy();
    // Người dùng tự kéo bản đồ thì thôi bám theo thẻ.
    act(() => map.props.onUserPan());
    expect(map.props.focusedId).toBeNull();
    vi.useRealTimers();
  });
});
