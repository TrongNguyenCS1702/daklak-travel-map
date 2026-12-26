// @vitest-environment jsdom
import { within, act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PLACES } from './data/places';
import { emptyPlan, type Plan } from './lib/itinerary';
import { encodePlan } from './lib/shareCodec';
import { preloadAreas } from './ui/areas/lazyAreas';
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
const BANNER = /^Lịch này được gửi cho bạn\. Bấm "Dùng lịch này" để lưu và sửa\. Lịch của người gửi không đổi\./;

// Các khu nạp khi cần: nạp sẵn để test thấy ngay, như lúc máy đã rảnh.
beforeAll(() => preloadAreas());

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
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

  it('is shown as a received plan on a clean device, and stored only after "Dùng lịch này"', () => {
    openLink(`#p=${encodePlan(shared)}`);
    render(<App />);
    expect(screen.getByText(BANNER)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Giữ lịch của mình' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Xem lịch gợi ý' })).toBeInTheDocument();
    expect(stored()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Dùng lịch này' }));
    expect(stored()?.slots['1-sang']).toEqual(['dray-nur']);
    expect(window.location.hash).toBe('#/lich-trinh');
    expect(screen.queryByText(BANNER)).not.toBeInTheDocument();
  });

  it('"Xem lịch gợi ý" leaves the received plan for the trial, storing nothing', () => {
    openLink(`#p=${encodePlan(shared)}`);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Xem lịch gợi ý' }));
    expect(screen.getByText('Đây là lịch gợi ý, chưa lưu.')).toBeInTheDocument();
    expect(stored()).toBeNull();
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
  }, 20_000);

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
  }, 20_000);
});

describe('plan on the map', () => {
  const plan: Plan = {
    ...emptyPlan(2),
    slots: { ...emptyPlan(2).slots, '1-sang': ['yok-don-voi', 'mo-vua-voi', 'cau-treo-buon-don'], '1-chieu': ['c_1', 'cho-dem-bmt'], '2-sang': ['ho-lak'] },
    custom: { c_1: { title: 'Ăn trưa', durationMin: 45 } },
  };
  const open = (hash: string) => {
    storePlan(plan);
    openLink(hash);
    render(<App />);
  };
  const desktop = () =>
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('900'), addEventListener() {}, removeEventListener() {} }));
  const row = (id: string) => document.querySelector<HTMLElement>(`[data-item="${id}"] .dong__hang`)!;
  afterEach(() => vi.unstubAllGlobals());

  it('gets the stops without hidden, roughly located or own items, and the day being viewed', () => {
    open('#/lich-trinh/ngay-2');
    expect(map.props.mode).toBe('lich-trinh');
    expect(map.props.activeDay).toBe(2);
    expect(map.props.stops).toEqual([
      { day: 1, id: 'yok-don-voi', order: 1 },
      { day: 1, id: 'cau-treo-buon-don', order: 3 },
      { day: 2, id: 'ho-lak', order: 1 },
    ]);
  });
  it('has no single day while all days are side by side', () => {
    desktop();
    vi.stubGlobal('innerWidth', 1440);
    open('#/lich-trinh/ngay-2');
    expect(map.props.activeDay).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Thu gọn' }));
    expect(map.props.activeDay).toBe(2);
  });
  it('moves to a row that is tapped or focused, and lets go on another day, a pan or another area', () => {
    open('#/lich-trinh');
    expect(map.props.focusedId).toBeNull();
    fireEvent.click(row('yok-don-voi'));
    expect(map.props.focusedId).toBe('yok-don-voi');
    fireEvent.focus(screen.getByRole('button', { name: /^Sắp xếp Cầu treo/ }));
    expect(map.props.focusedId).toBe('cau-treo-buon-don');
    act(() => map.props.onUserPan());
    expect(map.props.focusedId).toBeNull();
    fireEvent.click(row('mo-vua-voi'));
    expect(map.props.focusedId).toBeNull();
    fireEvent.click(row('yok-don-voi'));
    fireEvent.click(screen.getByRole('button', { name: /^Ngày 2,/ }));
    expect(map.props.focusedId).toBeNull();
    fireEvent.click(row('ho-lak'));
    fireEvent.click(screen.getByRole('link', { name: 'Khám phá' }));
    expect(map.props.focusedId).toBeNull();
    expect(map.props.mode).toBe('kham-pha');
  });
});

describe('plan and Chuẩn bị', () => {
  const pickDate = () => fireEvent.change(screen.getByLabelText('Ngày đi'), { target: { value: '2027-01-16' } });

  it('does not change a shared plan from Chuẩn bị', () => {
    storePlan(mine);
    openLink(`#p=${encodePlan(shared)}`);
    render(<App />);
    fireEvent.click(screen.getByRole('link', { name: 'Chuẩn bị' }));
    pickDate();
    expect(screen.getByText('Đây là lịch được gửi cho bạn. Chọn Dùng lịch này để sửa.')).toBeInTheDocument();
    expect(screen.getByLabelText('Ngày đi')).toHaveValue('');
    expect(stored()).toEqual(mine);
  });
  it('accepts the trial when a date is chosen, with the undo label', () => {
    openLink('#/chuan-bi');
    render(<App />);
    pickDate();
    expect(screen.getByText('Đã dùng lịch gợi ý. Đã chọn ngày đi 16/1')).toBeInTheDocument();
    expect(stored()?.startDate).toBe('2027-01-16');
  });
  it('goes to the board to choose a date, and from a closed visit to its day and Back', async () => {
    storePlan({ ...emptyPlan(2), slots: { ...emptyPlan(2).slots, '2-sang': ['bao-tang-dak-lak'] } });
    openLink('#/lich-trinh');
    render(<App />);
    fireEvent.click(screen.getByRole('link', { name: 'Chuẩn bị' }));
    expect(window.location.hash).toBe('#/chuan-bi');
    fireEvent.change(screen.getByLabelText('Ngày đi'), { target: { value: '2027-01-17' } });
    fireEvent.click(screen.getByRole('button', { name: 'Xem lịch ngày 2' }));
    expect(window.location.hash).toBe('#/lich-trinh/ngay-2');
    expect(screen.getByRole('heading', { name: 'Ngày 2, thứ Hai 18/1' })).toBeInTheDocument();
    act(() => window.history.back());
    await waitFor(() => expect(window.location.hash).toBe('#/chuan-bi'));
  });
});

describe('map fallback', () => {
  it('offers to load the map again', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'bản đồ giả' }));
    expect(screen.queryByRole('button', { name: 'bản đồ giả' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại bản đồ' }));
    expect(screen.getByRole('button', { name: 'bản đồ giả' })).toBeInTheDocument();
  }, 20_000);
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
    storePlan(emptyPlan(2));
    render(<App />);
    const regions = screen.getAllByRole('status');
    fireEvent.click(screen.getByRole('button', { name: /^Hồ Lắk/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào lịch' }));
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào Ngày 1, buổi sáng' }));
    const msg = screen.getByText('Đã thêm vào Ngày 1, buổi sáng.');
    expect(regions).toContain(msg.closest('[role="status"]'));
    expect(stored()?.slots['1-sang']).toEqual(['ho-lak']);
  }, 20_000);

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

describe('phone held sideways', () => {
  let wide = false;
  const listeners = new Set<() => void>();
  const turn = (sideways: boolean) => {
    wide = sideways;
    act(() => listeners.forEach((l) => l()));
  };
  const stub = () =>
    vi.stubGlobal('matchMedia', (q: string) => ({
      get matches() {
        return wide && q.includes('max-height');
      },
      addEventListener: (_: string, l: () => void) => listeners.add(l),
      removeEventListener: (_: string, l: () => void) => listeners.delete(l),
    }));
  afterEach(() => {
    wide = false;
    listeners.clear();
    vi.unstubAllGlobals();
  });

  it('switches to two columns and back, keeping the open place and the history', () => {
    stub();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^Hồ Lắk/ }));
    const length = window.history.length;
    expect(document.querySelector('.tam--sheet')).not.toBeNull();
    turn(true);
    expect(document.documentElement.dataset.boCuc).toBe('ngang');
    expect(document.querySelector('.tam--sheet')).toBeNull();
    expect(screen.getByRole('article', { name: /Hồ Lắk/ })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/kham-pha/ho-lak');
    expect(window.history.length).toBe(length);
    turn(false);
    expect(document.documentElement.dataset.boCuc).toBe('tam');
    expect(screen.getByRole('article', { name: /Hồ Lắk/ })).toBeInTheDocument();
  });

  it('keeps the day being viewed', () => {
    stub();
    storePlan(emptyPlan(3));
    openLink('#/lich-trinh/ngay-2');
    render(<App />);
    turn(true);
    expect(screen.getByRole('heading', { name: 'Ngày 2' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/lich-trinh/ngay-2');
  });
});

describe('focus never falls to the page body', () => {
  const click = (name: string | RegExp) => {
    const el = screen.getByRole('button', { name });
    el.focus();
    fireEvent.click(el);
  };
  const heading = () => screen.getByRole('heading', { name: 'Lịch trình' });
  const focused = (el: () => Element) => waitFor(() => expect(el()).toHaveFocus());
  const planned = (): Plan => ({ ...emptyPlan(2), slots: { ...emptyPlan(2).slots, '2-sang': ['ho-lak'] } });

  it('after "Dùng lịch này" on the trial banner', async () => {
    openLink('#/lich-trinh');
    render(<App />);
    click('Dùng lịch này');
    await focused(heading);
  });
  it('after "Tự xếp từ đầu"', async () => {
    openLink('#/lich-trinh');
    render(<App />);
    click('Tự xếp từ đầu');
    await focused(heading);
  });
  it.each(['Dùng lịch này', 'Giữ lịch của mình'])('after "%s" on a shared link', async (name) => {
    storePlan(mine);
    openLink(`#p=${encodePlan(shared)}`);
    render(<App />);
    click(name);
    await focused(heading);
  });
  it('after cancelling or adding an own item', async () => {
    storePlan(emptyPlan(2));
    openLink('#/lich-trinh');
    render(<App />);
    const add = () => screen.getAllByRole('button', { name: /^Thêm (quán|việc)/ })[0];
    add().focus();
    fireEvent.click(add());
    click('Huỷ');
    await focused(add);
    fireEvent.click(add());
    fireEvent.change(screen.getByLabelText('Tên việc'), { target: { value: 'Ăn trưa' } });
    click('Thêm');
    await focused(() => document.querySelector('[data-drop="1-sang"] .buoi__them')!);
  });
  it('after "Hoàn tác" in the toast', async () => {
    storePlan(emptyPlan(2));
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^Hồ Lắk/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào lịch' }));
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào Ngày 1, buổi sáng' }));
    click('Hoàn tác');
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
    expect(screen.getByTestId('toast')).not.toContainElement(document.activeElement as HTMLElement);
  }, 20_000);
  it('after "Xoá tìm kiếm"', async () => {
    render(<App />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'khongco' } });
    click('Xoá tìm kiếm');
    await focused(() => screen.getByRole('searchbox'));
  });
  it('after closing the date panel of the board', async () => {
    storePlan(planned());
    openLink('#/lich-trinh');
    render(<App />);
    click(/^Ngày đi và số ngày/);
    screen.getByLabelText('Ngày đi').focus();
    fireEvent.keyDown(screen.getByLabelText('Ngày đi'), { key: 'Escape' });
    await focused(() => screen.getByRole('button', { name: /^Ngày đi và số ngày/ }));
  });
  it('after removing the chip of a map cluster', async () => {
    render(<App />);
    act(() => map.props.onOpenCluster(['ako-dhong', 'bao-tang-dak-lak']));
    click(/^Bỏ lọc:/);
    await focused(() => screen.getByRole('button', { name: 'Lọc' }));
  });
  it('goes to the cluster chip when a cluster is opened over an open place', async () => {
    render(<App />);
    click(/^Hồ Lắk/);
    act(() => map.props.onOpenCluster(['ako-dhong', 'bao-tang-dak-lak']));
    await focused(() => screen.getByRole('button', { name: /^Bỏ lọc:/ }));
  });
  it('returns to the row of the board that opened a place, with a label that says so', async () => {
    storePlan(planned());
    openLink('#/lich-trinh/ngay-2');
    render(<App />);
    click(/^Hồ Lắk/);
    const back = screen.getByRole('button', { name: 'Quay lại lịch trình' });
    fireEvent.keyDown(back, { key: 'Escape' });
    await waitFor(() => expect(window.location.hash).toBe('#/lich-trinh/ngay-2'));
    await focused(() => screen.getByRole('button', { name: /^Hồ Lắk/ }));
  });
});

describe('first visit', () => {
  const LINE = 'Chọn chỗ đi, xếp lịch 2–3 ngày quanh Buôn Ma Thuột, xem cẩm nang và chuẩn bị đồ.';

  it('says what the site is, once, until it is dismissed', () => {
    render(<App />);
    expect(screen.getByText(LINE)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng lời giới thiệu' }));
    expect(screen.queryByText(LINE)).toBeNull();
    cleanup();
    render(<App />);
    expect(screen.queryByText(LINE)).toBeNull();
  });
  it('is not shown to someone with a plan', () => {
    storePlan(mine);
    render(<App />);
    expect(screen.queryByText(LINE)).toBeNull();
  });
  it('puts no day badge on cards or pins while the plan is only a trial', () => {
    render(<App />);
    expect(document.querySelector('.the__nhan .nhan:not(.nhan--luu-y, .nhan--video)')).toBeNull();
    expect(map.props.stops).toEqual([]);
    fireEvent.click(screen.getByRole('link', { name: 'Lịch trình' }));
    expect(map.props.stops.length).toBeGreaterThan(0);
  });
});

describe('shell details', () => {
  it('says so when the address names a place that does not exist', () => {
    openLink('#/kham-pha/khong-co');
    render(<App />);
    expect(screen.getByText('Không có địa điểm này nữa.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo' }));
    expect(screen.queryByText('Không có địa điểm này nữa.')).toBeNull();
  });
  it('names the document after the area and the open place', () => {
    render(<App />);
    expect(document.title).toBe('Khám phá · Đắk Lắk');
    fireEvent.click(screen.getByRole('button', { name: /^Hồ Lắk/ }));
    expect(document.title).toMatch(/^Hồ Lắk.* · Đắk Lắk$/);
    fireEvent.click(screen.getByRole('link', { name: 'Cẩm nang' }));
    expect(document.title).toBe('Cẩm nang · Đắk Lắk');
  });
  it('has a skip link to the content, before the tabs', () => {
    render(<App />);
    const skip = screen.getByRole('link', { name: 'Tới nội dung' });
    expect(document.querySelector('.khung a')).toBe(skip);
    fireEvent.click(skip);
    expect(screen.getByRole('main')).toHaveFocus();
  });
  it('puts the floating search box before the panel, so Tab reaches it first', () => {
    render(<App />);
    const box = screen.getByRole('searchbox');
    const card = screen.getByRole('button', { name: /^Hồ Lắk/ });
    expect(box.closest('.khung__chinh')).not.toBeNull();
    expect(box.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('raises the sheet when the keyboard reaches the text of a place', () => {
    openLink('#/kham-pha/ho-lak');
    render(<App />);
    expect(document.querySelector('.tam--vua')).not.toBeNull();
    act(() => screen.getAllByRole('link').find((a) => a.closest('.ct__nguon'))!.focus());
    expect(document.querySelector('.tam--cao')).not.toBeNull();
  });
});

describe('old visitor with an empty v1 plan', () => {
  it('gets the suggested plan, with nothing stored', () => {
    localStorage.setItem('dl-plan-v1', JSON.stringify({ v: 1, days: 2, slots: {}, unscheduled: [] }));
    openLink('#/lich-trinh');
    render(<App />);
    expect(screen.getByText('Đây là lịch gợi ý, chưa lưu.')).toBeInTheDocument();
    expect(stored()).toBeNull();
  });
});

describe('a received link and the history', () => {
  const other: Plan = { ...emptyPlan(2), slots: { ...emptyPlan(2).slots, '1-sang': ['ho-lak'] } };
  const hash = () => window.location.hash;
  const link = `#p=${encodePlan(shared)}`;
  const banner = () => screen.queryByText(BANNER);
  const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  /** Tải lại trang: dựng lại App, giữ địa chỉ, trạng thái lịch sử và sessionStorage. */
  const reload = () => {
    cleanup();
    render(<App />);
  };
  const back = async () => {
    const popped = new Promise((r) => window.addEventListener('popstate', r, { once: true }));
    await act(async () => {
      window.history.back();
      await popped;
    });
  };
  const receive = () => {
    storePlan(mine);
    openLink(link);
    render(<App />);
  };

  it('open, raise the sheet, accept, edit, Back, reload: the edited plan stays', async () => {
    receive();
    press('Mở rộng danh sách');
    press('Dùng lịch này');
    press(/^Sắp xếp Thác Dray Nur/);
    fireEvent.change(screen.getByRole('textbox', { name: /^Ghi chú cho/ }), { target: { value: 'đi sớm' } });
    expect(stored()?.notes['dray-nur']).toBe('đi sớm');
    await back();
    await waitFor(() => expect(hash()).toBe('#/lich-trinh'));
    expect(banner()).toBeNull();
    reload();
    expect(banner()).toBeNull();
    expect(stored()?.notes['dray-nur']).toBe('đi sớm');
  });

  it('declined, then Back: my own plan', async () => {
    receive();
    press('Mở rộng danh sách');
    press('Giữ lịch của mình');
    await back();
    await waitFor(() => expect(hash()).toBe('#/lich-trinh'));
    expect(banner()).toBeNull();
    expect(stored()).toEqual(mine);
  });

  it('a second link in the same tab is shown as a new received plan', async () => {
    receive();
    press('Giữ lịch của mình');
    await act(async () => {
      window.location.hash = `#p=${encodePlan(other)}`;
    });
    await waitFor(() => expect(banner()).not.toBeNull());
    expect(screen.getByRole('button', { name: /^Hồ Lắk/ })).toBeInTheDocument();
    expect(stored()).toEqual(mine);
    press('Dùng lịch này');
    expect(stored()?.slots['1-sang']).toEqual(['ho-lak']);
  });

  it('the same link opened again on purpose is shown again', async () => {
    receive();
    press('Giữ lịch của mình');
    await act(async () => {
      window.location.hash = link;
    });
    await waitFor(() => expect(banner()).not.toBeNull());
    expect(stored()).toEqual(mine);
  });

  it.each([
    ['the day', () => press(/^Ngày 2,/)],
    ['the area', () => fireEvent.click(screen.getByRole('link', { name: 'Cẩm nang' }))],
    ['the sheet level', () => press('Mở rộng danh sách')],
  ])('shows the received plan again on reload after changing %s', (_, change) => {
    receive();
    change();
    reload();
    expect(banner()).not.toBeNull();
    expect(stored()).toEqual(mine);
    press('Dùng lịch này');
    reload();
    expect(banner()).toBeNull();
    expect(stored()?.slots['1-sang']).toEqual(['dray-nur']);
  });

  it('a link that is the same as my plan opened mid-session asks nothing', async () => {
    storePlan(shared);
    openLink('#/kham-pha');
    render(<App />);
    await act(async () => {
      window.location.hash = link;
    });
    await waitFor(() => expect(hash()).toBe('#/lich-trinh'));
    expect(banner()).toBeNull();
  });

  it('still works when sessionStorage is blocked', async () => {
    for (const fn of ['getItem', 'setItem', 'removeItem'] as const) {
      const real = Storage.prototype[fn] as (...a: string[]) => unknown;
      vi.spyOn(Storage.prototype, fn).mockImplementation(function (this: Storage, ...a: string[]) {
        if (this === window.sessionStorage) throw new Error('blocked');
        return real.apply(this, a) as never;
      });
    }
    receive();
    press('Mở rộng danh sách');
    press('Dùng lịch này');
    await back();
    await waitFor(() => expect(hash()).toBe('#/lich-trinh'));
    expect(banner()).toBeNull();
    vi.restoreAllMocks();
  });
});

describe('device that cannot save', () => {
  const block = () => {
    const real = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (this === window.localStorage) throw new Error('full');
      real.call(this, k, v);
    });
  };
  const SAID = 'Máy này không cho lưu, bấm "Chia sẻ" để giữ link.';
  afterEach(() => vi.restoreAllMocks());

  it('does not claim the suggestion was saved', () => {
    block();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^Bảo tàng Đắk Lắk/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào lịch' }));
    fireEvent.click(screen.getByRole('button', { name: /^Thêm vào Ngày/ }));
    expect(screen.getByTestId('toast')).toHaveTextContent(SAID);
    expect(screen.getByTestId('toast')).not.toHaveTextContent('lưu lại');
  });
  it('says so after "Dùng lịch này" on the trial', () => {
    block();
    openLink('#/lich-trinh');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Dùng lịch này' }));
    expect(screen.getByTestId('toast')).toHaveTextContent(SAID);
  });
  it('says so in Chuẩn bị', () => {
    block();
    openLink('#/chuan-bi');
    render(<App />);
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    expect(screen.getByText('Máy này không cho lưu, đóng trang là mất phần này.')).toBeInTheDocument();
    expect(screen.queryByText(/^Phần này chỉ lưu trên máy bạn/)).toBeNull();
  });
});

describe('stop number on the place page', () => {
  it('skips hidden places, like the board and the map', () => {
    storePlan({ ...emptyPlan(2), slots: { ...emptyPlan(2).slots, '1-sang': ['cho-dem-bmt', 'ho-lak'] } });
    openLink('#/kham-pha/ho-lak');
    render(<App />);
    expect(document.querySelector('.tt .moc')).toHaveTextContent('1');
  });
});

describe('bad address', () => {
  it.each([
    ['#/cam-nang/khong-co', 'Không có mục này trong cẩm nang.'],
    ['#/sai', 'Không có trang này.'],
    ['#/lich-trinh/ngay-9', 'Không có trang này.'],
  ])('%s says so', (hash, text) => {
    openLink(hash);
    render(<App />);
    expect(screen.getByText(text)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo' }));
    expect(screen.queryByText(text)).toBeNull();
  });
  it.each(['', '#/', '#/kham-pha/', '#/cam-nang/voi', '#/chuan-bi'])('"%s" does not', (hash) => {
    openLink(hash);
    render(<App />);
    expect(screen.queryByRole('button', { name: 'Đóng thông báo' })).toBeNull();
  });
});

describe('headings that can take focus', () => {
  it.each(['#/chuan-bi', '#/cam-nang'])('%s', (hash) => {
    openLink(hash);
    render(<App />);
    expect(document.querySelector('.khu__ten')).toHaveAttribute('tabindex', '-1');
  });
});

describe('reload with the slot picker open', () => {
  it.each(['#/lich-trinh', '#/chuan-bi'])('drops the leftover layer entry on %s', async (hash) => {
    storePlan(mine);
    window.history.pushState({ dl: { i: 0 } }, '', `/${hash}`);
    window.history.pushState({ dl: { i: 0 }, lop: true }, '', `/${hash}`);
    render(<App />);
    await waitFor(() => expect(window.history.state?.lop).toBeUndefined());
  });
});

describe('photo credits on the board', () => {
  const photo = (id: string) => PLACES.find((p) => p.id === id)!.photos[0];
  const line = (id: string) => `${photo(id).credit}, ${photo(id).license}`;
  it('lists the credits of the thumbnails under each day, also for unscheduled ones', () => {
    storePlan({ ...emptyPlan(2), slots: { ...emptyPlan(2).slots, '1-sang': ['dray-nur'] }, unscheduled: ['ho-lak'] });
    openLink('#/lich-trinh');
    render(<App />);
    expect(document.querySelector('.ngay--1 .ngay__anh')).toHaveTextContent(line('dray-nur'));
    expect(document.querySelector('.ngay--0 .ngay__anh')).toHaveTextContent(line('ho-lak'));
  });
  it('has no line for a day without thumbnails', () => {
    storePlan(emptyPlan(2));
    openLink('#/lich-trinh');
    render(<App />);
    expect(document.querySelector('.ngay__anh')).toBeNull();
  });
});

describe('the board during the trip', () => {
  const trip = (startDate: string): Plan => ({ ...emptyPlan(2), startDate, slots: { ...emptyPlan(2).slots, '2-sang': ['ho-lak'] } });
  const iso = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const shown = () => screen.getByRole('heading', { level: 3, name: /^Ngày \d/ });

  it("opens on today's day", () => {
    storePlan(trip(iso(-1)));
    openLink('#/lich-trinh');
    render(<App />);
    expect(shown()).toHaveTextContent('Ngày 2');
  });
  it('outside the trip keeps the day looked at last', () => {
    storePlan(trip(iso(30)));
    openLink('#/lich-trinh/ngay-2');
    render(<App />);
    fireEvent.click(screen.getByRole('link', { name: 'Cẩm nang' }));
    fireEvent.click(screen.getByRole('link', { name: 'Lịch trình' }));
    expect(shown()).toHaveTextContent('Ngày 2');
  });
});

describe('hearts and the suggestions on the board', () => {
  const first = () => document.querySelector('[data-drop="1-trua"] .gy b')!.textContent;
  it('puts a place with a heart first', () => {
    storePlan({ ...emptyPlan(2), slots: { ...emptyPlan(2).slots, '1-sang': ['bao-tang-the-gioi-ca-phe'] } });
    openLink('#/lich-trinh');
    const view = render(<App />);
    const offered = [...document.querySelectorAll('[data-drop="1-trua"] .gy b')].map((e) => e.textContent);
    expect(offered.length).toBeGreaterThan(1);
    view.unmount();
    const liked = PLACES.find((p) => p.name === offered.at(-1))!;
    localStorage.setItem('dl-tim-v1', JSON.stringify({ v: 1, ids: [liked.id] }));
    render(<App />);
    expect(first()).toBe(liked.name);
  });
});

describe('a nearby eatery', () => {
  it('Back from it returns to the place being read, at the same spot', async () => {
    openLink('#/kham-pha/ho-lak');
    render(<App />);
    const eatery = await waitFor(() => document.querySelector<HTMLButtonElement>('.ct__quan button')!, { timeout: 3000 });
    document.querySelector('.ct__cuon')!.scrollTop = 900;
    fireEvent.click(eatery);
    expect(window.location.hash).toBe(`#/kham-pha/${eatery.dataset.id}`);
    act(() => window.history.back());
    await waitFor(() => expect(window.location.hash).toBe('#/kham-pha/ho-lak'));
    await waitFor(() => expect(document.querySelector('.ct__cuon')!.scrollTop).toBe(900));
  });
});

describe('the message at the foot of the screen', () => {
  it('goes away with the page it was about, unless the next one can undo it', async () => {
    openLink('#/kham-pha/bun-do-thu');
    render(<App />);
    const add = async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Thêm vào lịch' }));
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^(Thêm vào|Chuyển sang)/ }));
      await waitFor(() => expect(screen.getByTestId('toast')).toHaveTextContent('Bún đỏ Thu'));
    };
    await add();
    fireEvent.click(screen.getByRole('button', { name: 'Quay lại danh sách' }));
    await waitFor(() => expect(screen.getByTestId('toast').textContent).toBe(''));
    openLink('');
    cleanup();
    localStorage.clear();
    openLink('#/kham-pha/bun-do-thu');
    render(<App />);
    await add();
    act(() => {
      window.location.hash = '#/lich-trinh';
    });
    await screen.findByRole('heading', { name: 'Lịch trình' });
    expect(screen.getByTestId('toast')).toHaveTextContent('Bún đỏ Thu');
  });
});

describe('asking the travel date', () => {
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  const field = () => screen.queryByLabelText('Đi ngày nào?') as HTMLInputElement | null;

  it('comes once the suggested plan is taken, and goes when a date is picked', async () => {
    openLink('#/lich-trinh');
    render(<App />);
    expect(field()).toBeNull();
    press('Dùng lịch này');
    expect(field()).toBeInTheDocument();
    fireEvent.change(field()!, { target: { value: '0002-01-16' } }); // đang gõ dở năm
    expect(field()).toBeInTheDocument();
    fireEvent.change(field()!, { target: { value: '2027-01-16' } });
    expect(field()).toBeNull();
    expect(stored()?.startDate).toBe('2027-01-16');
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Lịch trình' })).toHaveFocus());
  });

  it('"Để sau" is not asked again in the session, on any way to take a plan', async () => {
    openLink('#/lich-trinh');
    render(<App />);
    press('Dùng lịch này');
    press('Để sau');
    expect(field()).toBeNull();
    cleanup();
    openLink(`#p=${encodePlan(shared)}`);
    render(<App />);
    press('Dùng lịch này');
    expect(field()).toBeNull();
  });

  it('also comes after "Xếp lịch giúp mình", not when the plan already has a date', () => {
    openLink('#/lich-trinh/xep-giup');
    render(<App />);
    press('Dùng lịch này');
    expect(field()).toBeInTheDocument();
    cleanup();
    sessionStorage.clear();
    openLink(`#p=${encodePlan({ ...shared, startDate: '2027-01-16' })}`);
    render(<App />);
    press('Dùng lịch này');
    expect(field()).toBeNull();
  });
});

it('marks a card without a photo that has a video, and only those', () => {
  render(<App />);
  const marked = [...document.querySelectorAll('.the')].filter((c) => c.querySelector('.nhan--video')).map((c) => c.getAttribute('data-id')!);
  expect(marked.length).toBeGreaterThan(0);
  for (const id of marked) expect(PLACES.find((p) => p.id === id)!.photos, id).toEqual([]);
});
