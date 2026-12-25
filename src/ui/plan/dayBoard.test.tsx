// @vitest-environment jsdom
/** Gợi ý, sắp lại, cảnh báo và nút sửa trên bảng lịch, với lịch sử hoàn tác thật. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Place } from '../../data/types';
import { emptyPlan, type Plan } from '../../lib/itinerary';
import { usePlanHistory } from '../../lib/planHistory';
import type { DayNumber } from '../../lib/route';
import PlanView, { type PlanViewProps } from './PlanView';

const mk = (id: string, name: string, extra: Partial<Place> = {}): Place => ({
  id, name, category: 'thien-nhien', tier: 'goi-y', cluster: 'trung-tam', lngLat: [108, 12.6],
  durationMin: 60, bestSlot: 'sang', why: 'w', tips: [], photos: [], sources: [], verifiedAt: '2026-12-01', ...extra,
});
const eat = (id: string, name: string, extra: Partial<Place> = {}) => mk(id, name, { category: 'an-uong', durationMin: 45, meals: ['trua'], ...extra });
const hours = (from: string, to: string) => [{ from, to }];

const planOf = (slots: Plan['slots'], extra: Partial<Plan> = {}): Plan => ({ ...emptyPlan(2), ...extra, slots: { ...emptyPlan(2).slots, ...slots } });
const flat = () => 10;

let latest: Plan;
let labels: string[];
type Rest = Partial<PlanViewProps> & { places: Place[] };
function Harness({ initial, ...rest }: { initial: Plan } & Rest) {
  const { plan, commit, undo, undoLabel } = usePlanHistory(initial);
  const [day, setDay] = useState<DayNumber>(1);
  latest = plan;
  return (
    <PlanView
      drive={flat}
      trial={false}
      desktop={false}
      onAccept={() => {}}
      onStartEmpty={() => {}}
      onPreviewDays={() => {}}
      onOpenPlace={() => {}}
      {...rest}
      plan={plan}
      day={day}
      onDay={setDay}
      undoLabel={undoLabel}
      onUndo={undo}
      onChange={(next, label) => {
        labels.push(label);
        commit(next, label);
      }}
    />
  );
}
const show = (initial: Plan, rest: Rest) => {
  labels = [];
  return render(<Harness initial={initial} {...rest} />);
};
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const slot = (key: string) => document.querySelector<HTMLElement>(`[data-drop="${key}"]`)!;
const names = (key: string) => [...slot(key).querySelectorAll('.dong__ten')].map((e) => e.textContent);
const undo = () => click(/^Hoàn tác:/);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('filling a free slot', () => {
  const places = [mk('a', 'Điểm A'), eat('q', 'Quán Một', { open: hours('07:00', '20:00') }), mk('b', 'Điểm B', { bestSlot: 'chieu' })];

  it('opens the noon block only, with the numbers of each idea', () => {
    show(planOf({ '1-sang': ['a'] }), { places });
    const noon = within(slot('1-trua')).getByRole('group', { name: 'Gợi ý cho Ngày 1, buổi trưa' });
    expect(noon).toHaveTextContent('Quán Một');
    expect(noon).toHaveTextContent('Lái thêm 10 phút, tới 11:10, ăn 45 phút.');
    expect(screen.getAllByRole('group', { name: /^Gợi ý cho/ })).toHaveLength(1);
    expect(within(slot('1-chieu')).getByRole('button', { name: /^Còn 4 giờ: 2 chỗ vừa giờ/ })).toHaveAttribute('aria-expanded', 'false');
  });

  it('adds in one tap, moves focus to the new item, and one undo takes it back', async () => {
    show(planOf({ '1-sang': ['a'] }), { places });
    click('Thêm Quán Một vào lịch');
    expect(names('1-trua')).toEqual(['Quán Một']);
    expect(labels).toEqual(['Đã thêm Quán Một vào Ngày 1, buổi trưa.']);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Quán Một' })).toHaveFocus());
    expect(screen.queryByRole('group', { name: /^Gợi ý cho/ })).toBeNull();
    undo();
    expect(latest.slots['1-trua']).toEqual([]);
  });

  it('opens another gap in place, closes the open one, and Escape goes back to the line', () => {
    show(planOf({ '1-sang': ['a'] }), { places });
    click(/^Còn 4 giờ: 2 chỗ vừa giờ/);
    expect(screen.getAllByRole('group', { name: /^Gợi ý cho/ })).toHaveLength(1);
    const block = within(slot('1-chieu')).getByRole('group', { name: 'Gợi ý cho Ngày 1, buổi chiều' });
    fireEvent.keyDown(block, { key: 'Escape' });
    expect(within(slot('1-chieu')).getByRole('button', { name: /^Còn 4 giờ/ })).toHaveFocus();
  });

  it('offers the places to eat nearest to where the traveller is', () => {
    const near = [...places, eat('r', 'Quán Hai')];
    show(planOf({ '1-sang': ['a'] }), { places: near, drive: (x, y) => (y === 'r' || x === 'r' ? 30 : 5) });
    click('Ăn gì gần đây');
    const list = within(slot('1-trua')).getByRole('group', { name: 'Quán gần cho Ngày 1, buổi trưa' });
    const shown = [...list.querySelectorAll('.gy b')].map((e) => e.textContent);
    expect(shown).toEqual(['Quán Một', 'Quán Hai']);
    expect(list).toHaveTextContent('Lái 30 phút, ăn 45 phút. Chưa rõ giờ mở.');
    click('Thêm Quán Hai vào lịch');
    expect(names('1-trua')).toEqual(['Quán Hai']);
  });

  it('offers nothing to add on a plan that was sent to the reader', () => {
    show(planOf({ '1-sang': ['a'] }), { places, readOnly: true });
    expect(screen.queryByRole('button', { name: /vào lịch$/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /chỗ vừa giờ/ })).toBeNull();
  });
});

describe('day summary', () => {
  const places = [mk('a', 'Điểm A', { priceFrom: 40000, priceTo: 50000 }), mk('b', 'Điểm B', { bestSlot: 'chieu' })];
  it('says the driving time, the cost and how many stops have no price, and sunset for an outdoor afternoon', () => {
    show(planOf({ '1-sang': ['a'], '1-chieu': ['b'] }), { places });
    const line = document.querySelector('.tom')!;
    expect(line).toHaveTextContent('Lái 30 phút. Vé và ăn khoảng 40–50 nghìn một người, 1 mục chưa có giá.');
    expect(line).toHaveTextContent(/Mặt trời lặn 17:\d\d/);
  });
  it('is not there for an empty day', () => {
    show(emptyPlan(2), { places });
    expect(document.querySelector('.tom')).toBeNull();
  });
});

describe('reorder', () => {
  const places = [mk('a', 'Điểm A', { durationMin: 45 }), mk('b', 'Điểm B', { durationMin: 45 })];
  const far: Record<string, number> = { 'bmt>a': 60, 'bmt>b': 10, 'a>b': 20, 'b>a': 20, 'a>bmt': 10, 'b>bmt': 60 };
  const drive = (x: string, y: string) => far[`${x}>${y}`] ?? 10;

  it('says the minutes saved and the new order, applies as one step and focuses the day', async () => {
    show(planOf({ '1-sang': ['a', 'b'] }), { places, drive });
    const button = screen.getByRole('button', { name: /Sắp lại ?cho gần, đỡ 1 giờ 40 lái/ });
    expect(button).toHaveTextContent('Đi Điểm B trước, rồi Điểm A');
    fireEvent.click(button);
    expect(names('1-sang')).toEqual(['Điểm B', 'Điểm A']);
    expect(labels).toEqual(['Đã sắp lại Ngày 1, đỡ 1 giờ 40 lái.']);
    expect(screen.queryByRole('button', { name: /^Sắp lại/ })).toBeNull();
    await waitFor(() => expect(screen.getByRole('heading', { level: 3, name: 'Ngày 1' })).toHaveFocus());
    undo();
    expect(latest.slots['1-sang']).toEqual(['a', 'b']);
  });
});

describe('warnings', () => {
  const museum = mk('m', 'Bảo Tàng', { category: 'buon-lang', open: hours('07:00', '17:00') });
  const other = mk('n', 'Nhà Cổ', { category: 'buon-lang', open: hours('07:00', '22:00') });

  it('states the exact fact and moves the item to a slot where it is open', async () => {
    show(planOf({ '1-toi': ['m'] }), { places: [museum] });
    expect(screen.getByText('Đóng cửa từ 17:00,').closest('p')).toHaveTextContent('bạn tới 18:10.');
    click(/^Chuyển sang (sáng|chiều)$/);
    expect(screen.queryByText('Đóng cửa từ 17:00,')).toBeNull();
    expect(latest.slots['1-toi']).toEqual([]);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sắp xếp Bảo Tàng' })).toHaveFocus());
    undo();
    expect(latest.slots['1-toi']).toEqual(['m']);
  });

  it('swaps for a similar place as one undo step, from the warning', async () => {
    show(planOf({ '1-toi': ['m'] }), { places: [museum, other] });
    click('Đổi chỗ tương tự');
    expect(screen.getByRole('group', { name: 'Đổi chỗ tương tự Bảo Tàng' })).toHaveFocus();
    click('Thêm Nhà Cổ vào lịch');
    expect(latest.slots['1-toi']).toEqual(['n']);
    expect(labels).toEqual(['Đã đổi Bảo Tàng sang Nhà Cổ.']);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Nhà Cổ' })).toHaveFocus());
    undo();
    expect(latest.slots['1-toi']).toEqual(['m']);
  });

  it('swaps from the item menu too', () => {
    show(planOf({ '1-sang': ['m'] }), { places: [museum, other] });
    click('Sắp xếp Bảo Tàng');
    click('Đổi chỗ tương tự');
    click('Thêm Nhà Cổ vào lịch');
    expect(latest.slots['1-sang']).toEqual(['n']);
  });

  it('offers to drop a stop when a slot is far too full, and only says "sát giờ" when barely', () => {
    const long = mk('l', 'Chỗ Lâu', { durationMin: 200 });
    const short = mk('s', 'Chỗ Nhỏ', { tier: 'them', durationMin: 60 });
    show(planOf({ '1-sang': ['l', 's'] }), { places: [long, short] });
    click('Bỏ Chỗ Nhỏ');
    expect(latest.slots['1-sang']).toEqual(['l']);
    cleanup();
    show(planOf({ '1-sang': ['l'] }), { places: [mk('l', 'Chỗ Lâu', { durationMin: 230 })], drive: () => 8 });
    expect(slot('1-sang')).toHaveTextContent('sát giờ');
    expect(screen.queryByText(/^Quá /)).toBeNull();
    expect(screen.getByRole('button', { name: /^Ngày 1,/ })).not.toHaveAccessibleName(/quá giờ/);
  });

  it('jumps to the first of several problems', () => {
    show(planOf({ '1-toi': ['m'], '1-chieu': ['l'] }), { places: [museum, mk('l', 'Chỗ Lâu', { durationMin: 300 })] });
    click('Xem 2 chỗ cần sửa');
    expect(document.activeElement).toBe(document.querySelector('[data-bao]'));
  });

  it('shows no fix buttons on a trial or a plan that was sent', () => {
    for (const flags of [{ trial: true }, { readOnly: true }]) {
      show(planOf({ '1-toi': ['m'] }), { places: [museum, other], ...flags });
      expect(screen.getByText('Đóng cửa từ 17:00,')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Chuyển sang|^Đổi chỗ|^Bỏ / })).toBeNull();
      cleanup();
    }
  });
});
