// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import * as build from '../../lib/buildPlan';
import { emptyPlan, type Plan } from '../../lib/itinerary';
import { LIKES_KEY } from '../../lib/likes';
import { encodeLikes } from '../../lib/likesLink';
import { encodePlan } from '../../lib/shareCodec';
import { STORAGE_KEY, storePlan } from '../../lib/storage';
import { preloadAreas } from '../areas/lazyAreas';

const map = vi.hoisted(() => ({ props: null as any }));
vi.mock('../../map/MapView', () => ({
  default: (props: any) => {
    map.props = props;
    return <div>bản đồ giả</div>;
  },
}));

import App from '../../App';

beforeAll(() => preloadAreas());
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const at = (hash: string) => window.history.replaceState(null, '', `/${hash}`);
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Plan | null;
const mine: Plan = { ...emptyPlan(3), slots: { ...emptyPlan(3).slots, '1-sang': ['ho-lak'] } };
const title = () => screen.queryByRole('heading', { name: 'Xếp lịch giúp mình' });
const summary = () => screen.getByTestId('xl-tong').textContent!;
const radio = (name: string) => screen.getByRole('radio', { name });
const chip = (name: string) => screen.getByRole('button', { name });
const lastInput = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.at(-1)![0] as build.BuildInput;
const open = (plan: Plan | null = mine) => {
  if (plan) storePlan(plan);
  at('#/lich-trinh/xep-giup');
  return render(<App />);
};

/** Trên điện thoại, "Đã thả tim" nằm trong bảng Lọc. */
const onlyHearted = async () => {
  fireEvent.click(await screen.findByRole('button', { name: /^Lọc/ }));
  const sheet = within(await screen.findByRole('dialog'));
  fireEvent.click(sheet.getByRole('button', { name: 'Đã thả tim' }));
  fireEvent.click(sheet.getByRole('button', { name: /^Xem \d+ điểm/ }));
};

describe('Xếp lịch giúp mình', () => {
  it('asks three questions with the defaults and shows a preview at once', () => {
    const spy = vi.spyOn(build, 'buildPlan');
    open({ ...mine, startDate: '2027-01-15' });
    expect(title()).toBeInTheDocument();
    expect(radio('3 ngày')).toBeChecked();
    expect(radio('Vừa')).toBeChecked();
    for (const name of ['Thiên nhiên', 'Buôn làng, văn hoá', 'Ăn uống', 'Cà phê']) expect(chip(name)).toHaveAttribute('aria-pressed', 'false');
    expect(lastInput(spy)).toMatchObject({ days: 3, pace: 'vua', tastes: [], must: [], startDate: '2027-01-15' });
    expect(summary()).toMatch(/^\d+ chỗ chơi, \d+ chỗ ăn, lái .+ cả chuyến\./);
    expect(screen.getByText('Vừa: khoảng 3 chỗ chơi mỗi ngày')).toBeInTheDocument();
    expect(screen.getByTestId('xl-tong')).toHaveAttribute('aria-live', 'polite');
    for (const d of [1, 2, 3]) expect(screen.getByText(`Ngày ${d}`)).toBeInTheDocument();
    // Màn rộng: tên điểm chia theo buổi.
    const slots = [...document.querySelectorAll('.xl__buoi')].map((dl) => [...dl.querySelectorAll('dt')].map((dt) => dt.textContent));
    expect(slots).toEqual(Array(3).fill(['Sáng', 'Trưa', 'Chiều', 'Tối']));
  });

  it('redraws the preview when an answer changes, without touching the saved plan', () => {
    const spy = vi.spyOn(build, 'buildPlan');
    open();
    const before = summary();
    fireEvent.click(radio('2 ngày'));
    expect(summary()).not.toBe(before);
    expect(screen.queryByText('Ngày 3')).not.toBeInTheDocument();
    fireEvent.click(chip('Cà phê'));
    fireEvent.click(radio('Dày'));
    expect(lastInput(spy)).toMatchObject({ days: 2, tastes: ['ca-phe'], pace: 'day' });
    expect(screen.getByText('Dày: khoảng 5 chỗ chơi mỗi ngày')).toBeInTheDocument();
    expect(stored()).toEqual(mine);
  });

  it('moves through a radio group with the arrow keys', () => {
    open();
    expect(radio('Vừa')).toHaveAttribute('tabindex', '0');
    expect(radio('Dày')).toHaveAttribute('tabindex', '-1');
    fireEvent.keyDown(radio('Vừa'), { key: 'ArrowRight' });
    expect(radio('Dày')).toBeChecked();
    expect(radio('Dày')).toHaveFocus();
    fireEvent.keyDown(radio('Dày'), { key: 'ArrowRight' });
    expect(radio('Thong thả')).toBeChecked();
    fireEvent.keyDown(radio('Thong thả'), { key: 'ArrowLeft' });
    expect(radio('Dày')).toBeChecked();
  });

  it('replaces the plan in one undo step', async () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Dùng lịch này' }));
    await waitFor(() => expect(window.location.hash).toBe('#/lich-trinh'));
    expect(title()).not.toBeInTheDocument();
    expect(screen.getByText('Đã thay bằng lịch mới.')).toBeInTheDocument();
    expect(stored()!.slots['1-toi']!.length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Hoàn tác' }));
    await waitFor(() => expect(stored()).toEqual(mine));
    expect(screen.getByRole('button', { name: 'Hoàn tác: chưa có gì để hoàn tác' })).toBeDisabled();
  });

  it('lets a first-time visitor take a plan while still looking at the suggested one', async () => {
    open(null);
    fireEvent.click(screen.getByRole('button', { name: 'Dùng lịch này' }));
    await waitFor(() => expect(stored()).not.toBeNull());
    expect(screen.queryByText('Đây là lịch gợi ý, chưa lưu.')).not.toBeInTheDocument();
  });

  it.each(['button', 'escape'])('closes with %s to the itinerary when opened by link, plan untouched', async (how) => {
    open();
    if (how === 'button') fireEvent.click(screen.getByRole('button', { name: 'Đóng' }));
    else fireEvent.keyDown(document.body, { key: 'Escape' });
    await waitFor(() => expect(title()).not.toBeInTheDocument());
    expect(window.location.hash).toBe('#/lich-trinh');
    expect(stored()).toEqual(mine);
  });

  it('opens from the top of a phone page, closes with Back and remembers the answers', async () => {
    storePlan(mine);
    at('#/lich-trinh');
    render(<App />);
    const openIt = () => {
      fireEvent.click(screen.getByRole('button', { name: 'Xếp lịch giúp mình' }));
    };
    openIt();
    expect(window.location.hash).toBe('#/lich-trinh/xep-giup');
    fireEvent.click(chip('Ăn uống'));
    window.history.back();
    await waitFor(() => expect(title()).not.toBeInTheDocument());
    expect(window.location.hash).toBe('#/lich-trinh');
    openIt();
    expect(chip('Ăn uống')).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.length).toBe(1);
  });

  it('is the main button of an empty plan', () => {
    storePlan(emptyPlan(2));
    at('#/lich-trinh');
    render(<App />);
    const button = screen.getByRole('button', { name: 'Xếp lịch giúp mình' });
    expect(button).toHaveClass('btn--primary');
    fireEvent.click(button);
    expect(radio('2 ngày')).toBeChecked();
  });

  it('builds from the hearted places and closes back to Khám phá', async () => {
    const ids = ['ho-lak', 'bao-tang-dak-lak'];
    localStorage.setItem(LIKES_KEY, JSON.stringify({ v: 1, ids }));
    storePlan(mine);
    at('#/kham-pha');
    const spy = vi.spyOn(build, 'buildPlan');
    render(<App />);
    await onlyHearted();
    fireEvent.click(screen.getByRole('button', { name: 'Mở rộng danh sách' }));
    fireEvent.click(screen.getByRole('button', { name: 'Xếp lịch từ 2 điểm' }));
    expect(screen.getByText('Xếp từ 2 điểm bạn đã thả tim')).toBeInTheDocument();
    expect(lastInput(spy).must).toEqual(ids);
    expect(summary()).toContain('Có 2 điểm bạn đã thả tim.');
    fireEvent.click(screen.getByRole('button', { name: 'Đóng' }));
    await waitFor(() => expect(window.location.hash).toBe('#/kham-pha'));
  });

  it('gives the reason for each place left out, in plain words', () => {
    const real = build.buildPlan;
    vi.spyOn(build, 'buildPlan').mockImplementation((input, ctx) => ({
      ...real(input, ctx),
      left: [
        { id: 'ho-lak', why: 'het-gio' },
        { id: 'dray-nur', why: 'qua-xa' },
      ],
    }));
    open();
    expect(screen.getByText('2 điểm không vừa lịch: Hồ Lắk (không vừa giờ), Thác Dray Nur (xa quá, đi riêng thì hơn).')).toBeInTheDocument();
  });

  it('says how much of the plan matches when the taste cannot fill it', () => {
    const real = build.buildPlan;
    vi.spyOn(build, 'buildPlan').mockImplementation((input, ctx) => ({ ...real(input, ctx), short: true, sights: 8, matched: 5 }));
    open();
    expect(screen.getByText('Lịch này có 5 chỗ đúng ý bạn, còn lại là chỗ khác gần đường.')).toBeInTheDocument();
  });

  it('draws the previewed route on the desktop map and puts the old one back', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.startsWith('(min-width: 900px)'),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    open();
    expect(map.props.stops.length).toBeGreaterThan(1);
    expect(map.props.activeDay).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng' }));
    await waitFor(() => expect(map.props.stops.map((s: any) => s.id)).toEqual(['ho-lak']));
  });

  it('does not claim a taste ran short when the gaps are about time', () => {
    const real = build.buildPlan;
    vi.spyOn(build, 'buildPlan').mockImplementation((input, ctx) => ({ ...real(input, ctx), short: true, sights: 5, matched: 5 }));
    open();
    expect(screen.getByText('Lịch này còn chỗ trống, mình không xếp thêm được cho vừa giờ.')).toBeInTheDocument();
    expect(screen.queryByText(/Loại này/)).not.toBeInTheDocument();
  });

  it('keeps my own items and unscheduled places, builds start times from scratch, and undo brings everything back', async () => {
    const full: Plan = {
      ...mine,
      startDate: '2027-01-15',
      custom: { c_1: { title: 'Trả phòng', durationMin: 30 }, c_2: { title: 'Mua quà', durationMin: 30 } },
      unscheduled: ['c_2', 'quan-son-phuong'],
      notes: { 'ho-lak': 'mang áo mưa' },
      // Giờ cũ đi muộn: xếp mới mà còn mang theo thì Yok Đôn rơi khỏi lịch.
      dayStart: { 1: 600, 2: 600, 3: 600 },
    };
    full.slots = { ...full.slots, '1-trua': ['c_1'] };
    const spy = vi.spyOn(build, 'buildPlan');
    open(full);
    expect(lastInput(spy)).not.toHaveProperty('dayStart');
    expect(screen.getByText('Giữ lại 2 việc riêng và 1 mục Chưa xếp của bạn.')).toBeInTheDocument();
    const before = stored();
    fireEvent.click(screen.getByRole('button', { name: 'Dùng lịch này' }));
    await waitFor(() => expect(window.location.hash).toBe('#/lich-trinh'));
    expect(stored()!.custom).toEqual(full.custom);
    expect(stored()!.notes['ho-lak']).toBe('mang áo mưa');
    expect(stored()!.startDate).toBe('2027-01-15');
    expect(Object.values(stored()!.slots).flat()).toContain('yok-don-voi');
    expect(Object.values(stored()!.dayStart ?? {})).not.toContain(600);
    expect(stored()!.unscheduled).toContain('quan-son-phuong');
    fireEvent.click(screen.getByRole('button', { name: 'Hoàn tác' }));
    await waitFor(() => expect(stored()).toEqual(before));
  });

  const heart = (ids: string[]) => localStorage.setItem(LIKES_KEY, JSON.stringify({ v: 1, ids }));

  it('builds from the places both hearted, and hands focus back to that button', async () => {
    heart(['ho-lak', 'bao-tang-dak-lak']);
    storePlan(mine);
    at('#t=' + encodeLikes({ v: 1, ids: ['ho-lak'] }));
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Xếp lịch từ 1 điểm chung' }));
    expect(screen.getByText('Xếp từ 1 điểm chung của hai bạn')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng' }));
    await waitFor(() => expect(window.location.hash).toBe('#/hop-y'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Xếp lịch từ 1 điểm chung' })).toHaveFocus());
  });

  describe('while looking at a plan someone sent', () => {
    const theirs: Plan = { ...emptyPlan(2), slots: { ...emptyPlan(2).slots, '1-sang': ['dray-nur'] } };
    const shared = () => {
      storePlan(mine);
      at(`#p=${encodePlan(theirs)}`);
      render(<App />);
    };
    const go = (hash: string) => {
      window.location.hash = hash;
    };

    it('offers no building from the hearted list', async () => {
      heart(['ho-lak', 'bao-tang-dak-lak']);
      shared();
      go('#/kham-pha');
      await onlyHearted();
      fireEvent.click(screen.getByRole('button', { name: 'Mở rộng danh sách' }));
      expect(screen.getByRole('button', { name: 'Gửi cho bạn' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Xếp lịch từ/ })).not.toBeInTheDocument();
    });

    it('offers no building from Hợp ý', async () => {
      heart(['ho-lak']);
      localStorage.setItem('dl-tim-ban', JSON.stringify({ v: 1, ids: ['ho-lak'] }));
      shared();
      go('#/hop-y');
      expect(await screen.findByRole('heading', { name: /Hợp ý/ })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Xếp lịch từ/ })).not.toBeInTheDocument();
    });

    it('shows the itinerary instead of the screen when its address is opened', async () => {
      shared();
      go('#/lich-trinh/xep-giup');
      await waitFor(() => expect(window.location.hash).toBe('#/lich-trinh'));
      expect(title()).not.toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: 'Dùng lịch này' })).toHaveLength(1);
      expect(stored()).toEqual(mine);
    });
  });
});
