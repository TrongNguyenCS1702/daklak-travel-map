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
/** Đi xa buổi sáng rồi về dài buổi tối: cả ngày lái hơn 4 giờ mà buổi nào cũng vừa. */
const longDay = (x: string, y: string) => (y === 'f' ? 170 : y === 'bmt' ? 70 : 5);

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
    expect(noon).toHaveTextContent('Lái thêm 10 phút, đến nơi 11:00, ăn 45 phút.');
    expect(screen.getAllByRole('group', { name: /^Gợi ý cho/ })).toHaveLength(1);
    expect(within(slot('1-chieu')).getByRole('button', { name: /^Còn 4 giờ 30: 1 chỗ vừa giờ/ })).toHaveAttribute('aria-expanded', 'false');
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
    click(/^Còn 4 giờ 30: 1 chỗ vừa giờ/);
    expect(screen.getAllByRole('group', { name: /^Gợi ý cho/ })).toHaveLength(1);
    const block = within(slot('1-chieu')).getByRole('group', { name: 'Gợi ý cho Ngày 1, buổi chiều' });
    fireEvent.keyDown(block, { key: 'Escape' });
    expect(within(slot('1-chieu')).getByRole('button', { name: /^Còn 4 giờ 30/ })).toHaveFocus();
  });

  it('offers the places to eat nearest to where the traveller is', () => {
    const near = [...places, eat('r', 'Quán Hai')];
    show(planOf({ '1-sang': ['a'] }), { places: near, drive: (x, y) => (y === 'r' || x === 'r' ? 30 : 5) });
    click('Ăn gì gần đây');
    const list = within(slot('1-trua')).getByRole('group', { name: 'Quán gần cho Ngày 1, buổi trưa' });
    const shown = [...list.querySelectorAll('.gy b')].map((e) => e.textContent);
    expect(shown).toEqual(['Quán Một', 'Quán Hai']);
    expect(list).toHaveTextContent('Lái 30 phút, ăn 45 phút. Chưa rõ giờ mở.');
    expect(list).not.toHaveTextContent('Điểm B');
    click('Thêm Quán Hai vào lịch');
    expect(names('1-trua')).toEqual(['Quán Hai']);
  });

  it('opens by itself only noon, or the first empty morning or afternoon', () => {
    const fed = planOf({ '1-sang': ['a'], '1-trua': ['q'] });
    show(fed, { places });
    expect(screen.getByRole('group', { name: 'Gợi ý cho Ngày 1, buổi chiều' })).toBeInTheDocument();
    cleanup();
    show(planOf({ '1-sang': ['a'], '1-trua': ['q'], '1-chieu': ['b'] }), { places: [...places, mk('c', 'Điểm C', { durationMin: 30 })] });
    expect(screen.queryByRole('group', { name: /^Gợi ý cho/ })).toBeNull();
    expect(screen.getAllByRole('button', { name: /chỗ vừa giờ/ }).length).toBeGreaterThan(0);
  });

  it('keeps what is being typed while the block opens and closes around it', () => {
    show(planOf({ '1-sang': ['a'] }), { places });
    click('Thêm việc riêng');
    fireEvent.change(screen.getByRole('textbox', { name: 'Tên việc' }), { target: { value: 'Ngủ trưa' } });
    fireEvent.click(within(slot('1-chieu')).getByRole('button', { name: /chỗ vừa giờ/ }));
    expect(screen.getByRole('textbox', { name: 'Tên việc' })).toHaveValue('Ngủ trưa');
  });

  it('gives the focus to "Ăn gì gần đây" when Escape closes the nearby list', () => {
    const near = [eat('r', 'Quán Xa', { durationMin: 160 })];
    show(planOf({ '1-sang': ['a'] }), { places: [places[0], ...near] });
    click('Ăn gì gần đây');
    fireEvent.keyDown(screen.getByRole('group', { name: /^Quán gần/ }), { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Ăn gì gần đây' })).toHaveFocus();
  });

  it('starts an afternoon header at the real arrival when that is after 13:30', () => {
    show(planOf({ '1-sang': ['a'], '1-chieu': ['b'] }), { places: [mk('a', 'Điểm A', { durationMin: 360 }), places[2]] });
    expect(slot('1-chieu')).toHaveTextContent('từ 13:50');
  });

  it('never offers somewhere to sleep, nor a lunch-only place in the morning or afternoon', () => {
    const list = [mk('a', 'Điểm A'), eat('q', 'Cơm Trưa'), mk('n', 'Khách Sạn', { category: 'luu-tru' }), eat('s', 'Phở Sáng', { meals: ['sang'] })];
    show(planOf({ '1-sang': ['a'], '1-trua': ['q'] }), { places: list });
    expect(screen.queryByRole('button', { name: /^Thêm (Khách Sạn|Cơm Trưa|Phở Sáng) vào lịch/ })).toBeNull();
  });

  it('prefers a place with a heart', () => {
    const list = [mk('a', 'Điểm A'), eat('q', 'Quán Một'), eat('r', 'Quán Tim')];
    show(planOf({ '1-sang': ['a'] }), { places: list, liked: new Set(['r']) });
    expect(document.querySelector('.gy b')).toHaveTextContent('Quán Tim');
  });

  it('offers nothing to add on a plan that was sent to the reader', () => {
    show(planOf({ '1-sang': ['a'] }), { places, readOnly: true });
    expect(screen.queryByRole('button', { name: /vào lịch$/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /chỗ vừa giờ/ })).toBeNull();
  });
});

describe('day summary', () => {
  const places = [mk('a', 'Điểm A', { priceFrom: 40000, priceTo: 50000 }), mk('b', 'Điểm B', { bestSlot: 'chieu' })];
  it('says how many places lack a price when the day has no money figure at all', () => {
    const more = [...places, mk('c', 'Điểm C'), mk('n', 'Khách Sạn', { category: 'luu-tru' })];
    show(planOf({ '1-sang': ['b', 'c'], '1-toi': ['n'] }), { places: more });
    expect(document.querySelector('.tom')).toHaveTextContent('Chưa có giá cho 2 chỗ.');
  });
  it('says the driving time, the cost and how many stops have no price, and sunset for an outdoor afternoon', () => {
    show(planOf({ '1-sang': ['a'], '1-chieu': ['b'] }), { places });
    const line = document.querySelector('.tom')!;
    expect(line).toHaveTextContent('Lái 30 phút. Vé và món khoảng 40.000–50.000 đ một người, 1 chỗ chưa có giá.');
    expect(line).toHaveTextContent(/Mặt trời lặn 17:\d\d/);
  });
  it('never says free while a stop has no price or a known cost', () => {
    const more = [...places, mk('chua', 'Chùa', { goodFor: ['mien-phi'] }), { ...mk('ho-lak', 'Hồ Lắk'), ticket: 'Ngắm hồ miễn phí' }];
    const line = () => document.querySelector('.tom')!;
    show(planOf({ '1-sang': ['chua'] }), { places: more });
    expect(line()).toHaveTextContent('Vé và món: miễn phí.');
    cleanup();
    show(planOf({ '1-sang': ['chua'], '1-chieu': ['b'] }), { places: more });
    expect(line()).toHaveTextContent('Chưa có giá cho 1 chỗ.');
    expect(line()).not.toHaveTextContent('miễn phí');
    cleanup();
    // Thuyền 150.000 đ chở hai người, như dòng trong bảng chi phí.
    show(planOf({ '1-sang': ['chua', 'ho-lak'] }), { places: more });
    expect(line()).toHaveTextContent('Vé và món khoảng 75.000 đ một người.');
  });
  it('is not there for an empty day', () => {
    show(emptyPlan(2), { places });
    expect(document.querySelector('.tom')).toBeNull();
  });
});

describe('reorder on a plan sent to the reader', () => {
  it('has no button where the reader own plan would have one', () => {
    const places = [mk('a', 'Điểm A', { durationMin: 45 }), mk('b', 'Điểm B', { durationMin: 45 })];
    const far: Record<string, number> = { 'bmt>a': 60, 'bmt>b': 10, 'a>b': 20, 'b>a': 20, 'a>bmt': 10, 'b>bmt': 60 };
    const drive = (x: string, y: string) => far[`${x}>${y}`] ?? 10;
    show(planOf({ '1-sang': ['a', 'b'] }), { places, drive });
    expect(screen.getByRole('button', { name: /^Sắp lại/ })).toBeInTheDocument();
    cleanup();
    show(planOf({ '1-sang': ['a', 'b'] }), { places, drive, readOnly: true });
    expect(screen.queryByRole('button', { name: /^Sắp lại/ })).toBeNull();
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
    expect(screen.getByText('Đóng cửa từ 17:00,').closest('p')).toHaveTextContent('bạn tới 18:00.');
    click(/^Chuyển sang (sáng|chiều)$/);
    expect(screen.queryByText('Đóng cửa từ 17:00,')).toBeNull();
    expect(latest.slots['1-toi']).toEqual([]);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sửa Bảo Tàng' })).toHaveFocus());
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
    click('Sửa Bảo Tàng');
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

  it('counts only the heavy warnings and jumps to the closed place, not to the long drive note', () => {
    show(planOf({ '1-sang': ['f'], '1-toi': ['m'] }), { places: [mk('f', 'Nơi Xa'), museum], drive: longDay });
    expect(screen.getByText('Lái 4 giờ 5 trong ngày.')).toBeInTheDocument();
    click('Xem 1 chỗ cần sửa');
    expect(document.activeElement).toHaveTextContent('Đóng cửa từ 17:00,');
  });

  it('jumps to the first of several problems in the order of the day', () => {
    show(planOf({ '1-toi': ['m'], '1-chieu': ['l'] }), { places: [museum, mk('l', 'Chỗ Lâu', { durationMin: 300 })] });
    click('Xem 2 chỗ cần sửa');
    expect(document.activeElement).toHaveTextContent('Quá ');
  });

  it('counts neither "sát giờ" nor light notes', () => {
    show(planOf({ '1-sang': ['l'] }), { places: [mk('l', 'Chỗ Lâu', { durationMin: 230 })], drive: () => 8 });
    expect(screen.queryByRole('button', { name: /chỗ cần sửa/ })).toBeNull();
  });

  it('offers a similar place beside an overloaded slot, for the stop it would drop', () => {
    const long = mk('l', 'Chỗ Lâu', { durationMin: 190 });
    const big = mk('s', 'Chỗ Vừa', { tier: 'them', durationMin: 90 });
    const small = mk('t', 'Chỗ Gọn', { durationMin: 15 });
    show(planOf({ '1-sang': ['l', 's'] }), { places: [long, big, small] });
    const box = screen.getByText(/^Quá /).closest<HTMLElement>('.bao')!;
    fireEvent.click(within(box).getByRole('button', { name: 'Đổi chỗ tương tự' }));
    click('Thêm Chỗ Gọn vào lịch');
    expect(latest.slots['1-sang']).toEqual(['l', 't']);
    expect(screen.queryByText(/^Quá /)).toBeNull();
  });

  it('gives the focus back to the item after "Giữ" and after Escape', () => {
    show(planOf({ '1-toi': ['m'] }), { places: [museum, other] });
    click('Đổi chỗ tương tự');
    click('Giữ Bảo Tàng');
    expect(screen.getByRole('button', { name: 'Sửa Bảo Tàng' })).toHaveFocus();
    click('Đổi chỗ tương tự');
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Sửa Bảo Tàng' })).toHaveFocus();
  });

  it('drops a closed place when no other time works, keeps the focus on the board and says nothing is left open', async () => {
    const never = mk('z', 'Nơi Đóng', { open: hours('01:00', '02:00') });
    show(planOf({ '1-sang': ['z'] }), { places: [never] });
    click('Bỏ khỏi lịch');
    expect(latest.slots['1-sang']).toEqual([]);
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
  });

  it('closes the swap list when its item moves away', () => {
    show(planOf({ '1-sang': ['m'] }), { places: [museum, other] });
    click('Sửa Bảo Tàng');
    click('Đổi chỗ tương tự');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Sửa Bảo Tàng' }), { key: 'ArrowDown' });
    expect(screen.queryByRole('group', { name: /^Đổi chỗ tương tự/ })).toBeNull();
    undo();
    expect(screen.queryByRole('group', { name: /^Đổi chỗ tương tự/ })).toBeNull();
  });

  it('reads out a warning that an action has just caused, not the ones already there', () => {
    show(planOf({ '1-sang': ['m'] }), { places: [museum] });
    const news = () => screen.getByTestId('canh-moi');
    expect(news()).toHaveTextContent('');
    const handle = screen.getByRole('button', { name: 'Sửa Bảo Tàng' });
    for (let i = 0; i < 3; i++) fireEvent.keyDown(screen.getByRole('button', { name: handle.getAttribute('aria-label')! }), { key: 'ArrowDown' });
    expect(latest.slots['1-toi']).toEqual(['m']);
    expect(news()).toHaveTextContent('Ngày 1, Bảo Tàng: Đóng cửa từ 17:00, bạn tới 18:00.');
  });

  it('warns about a long drive and about sunset without offering a fix', () => {
    const lake = mk('h', 'Hồ Chiều', { bestSlot: 'chieu', goodFor: ['hoang-hon'] });
    show(planOf({ '1-sang': ['f'], '1-chieu': ['x'], '1-toi': ['h'] }), { places: [mk('f', 'Nơi Xa'), mk('x', 'Chỗ Nghỉ', { durationMin: 255 }), lake], drive: longDay });
    expect(screen.getByText(/^Tới sau khi mặt trời lặn \(17:\d\d\)\.$/).closest('.bao')).toHaveClass('bao--nhe');
    expect(screen.getByText('Lái 4 giờ 10 trong ngày.').closest('.bao')).toHaveClass('bao--nhe');
    expect(screen.queryByRole('button', { name: /chỗ cần sửa|^Chuyển sang/ })).toBeNull();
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

describe('how long, in words that fit the place', () => {
  it('says eat, sit and check in on the board', () => {
    const places = [eat('q', 'Quán Cơm'), mk('c', 'Cà Phê', { category: 'ca-phe' }), mk('n', 'Chỗ Nghỉ', { category: 'luu-tru', durationMin: 180 })];
    show(planOf({ '1-trua': ['q'], '1-chieu': ['c'], '1-toi': ['n'] }), { places });
    expect(slot('1-trua')).toHaveTextContent('ăn 45 phút');
    expect(slot('1-chieu')).toHaveTextContent('ngồi 1 giờ');
    expect(slot('1-toi')).toHaveTextContent('nhận phòng');
    expect(slot('1-toi').querySelector('.dong__lau')).toHaveTextContent(/^nhận phòng$/);
  });
});

describe('day buttons on a phone', () => {
  const places = [
    mk('a', 'Vườn quốc gia Yok Đôn: tour ngắm voi', { durationMin: 150 }), eat('q', 'Quán Ăn'),
    mk('b', 'Hồ Lắk: thuyền độc mộc'), mk('c', 'Bến nhỏ', { durationMin: 20 }),
  ];
  const plan = planOf({ '1-sang': ['c', 'a'], '1-trua': ['q'], '1-chieu': ['b'] });
  const tab = (day: number) => document.querySelector<HTMLElement>(`[data-drop-day="${day}"]`)!;

  it('name the two main stops of the day in the order of the trip, and the driving time', () => {
    show(plan, { places, desktop: false });
    expect([...tab(1).children].map((x) => x.textContent)).toEqual(['', 'Ngày 1', 'Yok Đôn', 'Hồ Lắk', 'Lái 50 phút']);
    expect(tab(1)).toHaveAccessibleName(/^Ngày 1, 4 điểm, từ 7:30 .*Yok Đôn và Hồ Lắk, lái 50 phút$/);
    expect(tab(2)).toHaveTextContent('Ngày 2Trống');
    fireEvent.click(tab(2));
    expect(tab(2)).toHaveAttribute('aria-pressed', 'true');
    expect(document.querySelector('.dai')).toBeNull();
  });

  it('stay woven strips on a wide screen', () => {
    show(plan, { places, desktop: true });
    expect(document.querySelectorAll('.dai')).toHaveLength(2);
    expect(document.querySelector('.ngay-nut')).toBeNull();
  });
});

describe('an afternoon that ends with a sunset', () => {
  const cafe = mk('hh', 'Quán Ngắm Chiều', { category: 'ca-phe', bestSlot: 'chieu', goodFor: ['hoang-hon'] });
  it('takes an own item before the sunset place', () => {
    show(planOf({ '1-sang': ['a'], '1-chieu': ['hh'] }), { places: [mk('a', 'Điểm A'), cafe], drive: flat });
    click('Thêm việc riêng');
    fireEvent.change(screen.getByRole('combobox', { name: 'Buổi' }), { target: { value: '1-chieu' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Tên việc' }), { target: { value: 'Ngủ trưa' } });
    click('Thêm');
    expect(latest.slots['1-chieu']).toEqual(['c_1', 'hh']);
  });
  it('shows one light line when something was put behind it', () => {
    show(planOf({ '1-chieu': ['hh', 'a'] }), { places: [mk('a', 'Điểm A'), cafe], drive: flat });
    expect(screen.getByText('Đưa xuống cuối buổi chiều').closest('.bao')).toHaveClass('bao--nhe');
  });
});
