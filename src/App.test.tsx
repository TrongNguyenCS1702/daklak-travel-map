// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyPlan, type Plan } from './lib/itinerary';
import { encodePlan } from './lib/shareCodec';
import { STORAGE_KEY, storePlan } from './lib/storage';

const map = vi.hoisted(() => ({ mounts: 0 }));
vi.mock('./map/MapView', async () => {
  const { useEffect } = await import('react');
  return {
    default: ({ onFallback, selectedId }: { onFallback: () => void; selectedId: string | null }) => {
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
const BANNER = /^Lịch được gửi cho bạn:/;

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

describe('plan board', () => {
  const openShared = () => {
    storePlan(mine);
    openLink(`#p=${encodePlan(shared)}`);
    render(<App />);
  };

  it('refuses edits from Khám phá while viewing a shared plan', () => {
    openShared();
    fireEvent.click(screen.getByRole('link', { name: 'Khám phá' }));
    fireEvent.click(screen.getByRole('button', { name: /^Hồ Lắk/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào lịch' }));
    fireEvent.click(screen.getByRole('button', { name: /^Thêm vào Ngày/ }));
    expect(screen.getByText('Đây là lịch được gửi cho bạn. Chọn Dùng lịch này để sửa.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hoàn tác' })).not.toBeInTheDocument();
    expect(stored()).toEqual(mine);
  });

  it('offers to undo after using the shared plan', () => {
    openShared();
    fireEvent.click(screen.getByRole('button', { name: 'Dùng lịch này' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hoàn tác' }));
    expect(stored()).toEqual(mine);
  });

  it('shows the suggestion on a first visit and stores it only when accepted', () => {
    openLink('#/lich-trinh');
    render(<App />);
    expect(screen.getByText('Đây là lịch gợi ý, chưa lưu.')).toBeInTheDocument();
    expect(stored()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Dùng lịch này' }));
    expect(stored()?.days).toBe(2.5);
  });

  it('keeps the chosen day in the address', () => {
    storePlan(emptyPlan(3));
    openLink('#/lich-trinh');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Ngày 2, trống' }));
    expect(window.location.hash).toBe('#/lich-trinh/ngay-2');
    expect(screen.getByRole('heading', { name: 'Ngày 2' })).toBeInTheDocument();
  });
});

describe('plan board: undo', () => {
  it('brings back a note that was typed, left, then cleared', () => {
    storePlan({ ...emptyPlan(2), slots: { ...emptyPlan(2).slots, '1-sang': ['ho-lak'] } });
    openLink('#/lich-trinh');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^Sắp xếp Hồ Lắk/ }));
    const note = () => screen.getByRole('textbox', { name: /^Ghi chú cho/ });
    fireEvent.focus(note());
    fireEvent.change(note(), { target: { value: 'đi sớm' } });
    fireEvent.blur(note());
    fireEvent.focus(note());
    fireEvent.change(note(), { target: { value: '' } });
    fireEvent.blur(note());
    fireEvent.click(screen.getByRole('button', { name: /^Hoàn tác: / }));
    expect(stored()?.notes['ho-lak']).toBe('đi sớm');
  });

  it('tells a first-time visitor that adding saved the suggestion, and undo takes that back', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^Buôn Đôn|^Bảo tàng Đắk Lắk/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào lịch' }));
    fireEvent.click(screen.getByRole('button', { name: /^Thêm vào Ngày/ }));
    expect(screen.getByText(/^Đã thêm Bảo tàng Đắk Lắk.* vào lịch gợi ý và lưu lại\.$/)).toBeInTheDocument();
    expect(stored()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Hoàn tác' }));
    expect(stored()).toBeNull();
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
    storePlan(emptyPlan(2));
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
