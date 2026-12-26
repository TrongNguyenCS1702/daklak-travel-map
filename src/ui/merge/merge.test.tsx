// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { emptyPlan, type Plan } from '../../lib/itinerary';
import { encodePlan } from '../../lib/shareCodec';
import { STORAGE_KEY, storePlan } from '../../lib/storage';
import { preloadAreas } from '../areas/lazyAreas';

vi.mock('../../map/MapView', () => ({ default: () => <div>bản đồ giả</div> }));

import App from '../../App';

beforeAll(() => preloadAreas());
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, '', '/');
});

const plan = (slots: Plan['slots']): Plan => ({ ...emptyPlan(2), slots: { ...emptyPlan(2).slots, ...slots } });
const mine = plan({ '1-sang': ['nha-day-buon-ma-thuot'], '1-chieu': ['dray-nur'] });
const theirs = plan({ '2-chieu': ['buon-jun'], '2-sang': ['dray-nur'] });
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Plan | null;

function open(a: Plan | null = mine, b: Plan = theirs) {
  if (a) storePlan(a);
  window.history.replaceState(null, '', `/#p=${encodePlan(b)}`);
  render(<App />);
}
const openMerge = () => fireEvent.click(screen.getByRole('button', { name: 'Gộp hai lịch' }));
const dialog = () => screen.getByRole('dialog', { name: 'Gộp hai lịch' });
const box = (name: string) => within(dialog()).getByRole('checkbox', { name });
const merge = (n: number) => fireEvent.click(within(dialog()).getByRole('button', { name: `Gộp ${n} thay đổi` }));
const gone = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

const ADD = 'Bạn kia thêm Buôn Jun, chiều Ngày 2';
const DROP = 'Bạn kia bỏ Nhà đày Buôn Ma Thuột';
const MOVE = 'Bạn kia chuyển Thác Dray Nur từ Ngày 1 chiều sang Ngày 2 sáng';

describe('Gộp hai lịch', () => {
  it('lists the differences, with only the additions that have room ticked', () => {
    open();
    openMerge();
    expect(box(ADD)).toBeChecked();
    expect(box(DROP)).not.toBeChecked();
    expect(box(MOVE)).not.toBeChecked();
    expect(within(dialog()).getByRole('button', { name: 'Gộp 1 thay đổi' })).toBeEnabled();
    fireEvent.click(box(ADD));
    expect(within(dialog()).getByRole('button', { name: 'Gộp 0 thay đổi' })).toBeDisabled();
    expect(stored()).toEqual(mine);
  });

  it('keeps the two old choices, and offers no merge without a plan of my own', () => {
    open(null);
    expect(screen.getByRole('button', { name: 'Dùng lịch này' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gộp hai lịch' })).not.toBeInTheDocument();
  });

  it.each([
    [ADD, { '1-chieu': ['dray-nur'], '2-chieu': ['buon-jun'] }],
    [DROP, { '1-sang': [] }],
    [MOVE, { '1-chieu': [], '2-sang': ['dray-nur'] }],
  ])('applies "%s" alone, then undoes it', async (row, expected) => {
    open();
    openMerge();
    if (row !== ADD) {
      fireEvent.click(box(ADD));
      fireEvent.click(box(row));
    }
    merge(1);
    await gone();
    for (const [key, ids] of Object.entries(expected)) expect([...stored()!.slots[key as '1-sang']!].sort()).toEqual([...ids].sort());
    expect(screen.getByText('Đã gộp 1 thay đổi.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gộp hai lịch' })).not.toBeInTheDocument();
    expect(window.location.hash).toBe('#/lich-trinh');
    fireEvent.click(screen.getByRole('button', { name: 'Hoàn tác' }));
    await waitFor(() => expect(stored()).toEqual(mine));
  });

  it('merges every ticked line as one step', async () => {
    open();
    openMerge();
    fireEvent.click(box(DROP));
    fireEvent.click(box(MOVE));
    merge(3);
    await gone();
    expect(screen.getByText('Đã gộp 3 thay đổi.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Hoàn tác' }));
    await waitFor(() => expect(stored()).toEqual(mine));
    expect(screen.getByRole('button', { name: 'Hoàn tác: chưa có gì để hoàn tác' })).toBeDisabled();
  });

  it('says which place went to Chưa xếp because its part of the day is full', async () => {
    const full = plan({ '1-sang': ['yok-don-voi', 'cau-treo-buon-don'] });
    open(full, plan({ '1-sang': ['yok-don-voi', 'cau-treo-buon-don', 'buon-jun'] }));
    openMerge();
    // Hết chỗ thì không tích sẵn, và nói ngay trên dòng.
    const row = box('Bạn kia thêm Buôn Jun, sáng Ngày 1');
    expect(row).not.toBeChecked();
    expect(row).toHaveAccessibleDescription('Buổi đó hết chỗ, sẽ vào Chưa xếp');
    fireEvent.click(row);
    merge(1);
    await gone();
    expect(stored()!.unscheduled).toEqual(['buon-jun']);
    expect(screen.getByText('Đã gộp 1 thay đổi. Buôn Jun vào Chưa xếp vì buổi đã đầy.')).toBeInTheDocument();
  });

  it.each([
    ['the date', { ...mine, startDate: '2027-01-15' }],
    ['the length', { ...mine, days: 3 as const }],
    ['the order inside a part of the day', plan({ '1-sang': ['nha-day-buon-ma-thuot'], '1-chieu': ['dray-nur'], '1-toi': [] })],
  ])('says there is no other place to merge when only %s differs', (what, other) => {
    const base = what.startsWith('the order') ? plan({ '1-sang': ['nha-day-buon-ma-thuot', 'ako-dhong'] }) : mine;
    open(base, what.startsWith('the order') ? plan({ '1-sang': ['ako-dhong', 'nha-day-buon-ma-thuot'] }) : other);
    openMerge();
    expect(within(dialog()).getByText('Không có điểm nào khác để gộp.')).toBeInTheDocument();
    expect(within(dialog()).queryByRole('button', { name: /^Gộp \d/ })).not.toBeInTheDocument();
  });

  it('lists their note as its own ticked line and copies it only when ticked', async () => {
    const note = 'Bạn kia ghi ở Thác Dray Nur: "mang dép"';
    open(mine, { ...theirs, notes: { 'dray-nur': 'mang dép' } });
    openMerge();
    expect(box(note)).toBeChecked();
    fireEvent.click(box(note));
    fireEvent.click(box(MOVE));
    merge(2);
    await gone();
    expect(stored()!.notes).toEqual({});
  });

  it('says a place from a day my trip does not have will be unscheduled', () => {
    open(mine, { ...emptyPlan(3), slots: { ...emptyPlan(3).slots, '1-sang': mine.slots['1-sang'], '1-chieu': ['dray-nur'], '3-sang': ['buon-jun'] } });
    openMerge();
    expect(box('Bạn kia thêm Buôn Jun ở Ngày 3 (chuyến của bạn không có), sẽ vào Chưa xếp')).not.toBeChecked();
  });

  it.each(['back', 'escape', 'button'])('closes with %s and leaves the choice open', async (how) => {
    open();
    openMerge();
    if (how === 'back') window.history.back();
    else if (how === 'escape') fireEvent.keyDown(box(ADD), { key: 'Escape' });
    else fireEvent.click(within(dialog()).getByRole('button', { name: 'Đóng' }));
    await gone();
    expect(screen.getByRole('button', { name: 'Gộp hai lịch' })).toBeInTheDocument();
    expect(stored()).toEqual(mine);
  });
});
