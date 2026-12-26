// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Place } from '../../data/types';
import { emptyPlan, type DayLength, type Plan } from '../../lib/itinerary';
import type { DayNumber } from '../../lib/route';
import PlanView, { type PlanViewProps } from './PlanView';

const mk = (id: string, name: string, durationMin = 60, extra: Partial<Place> = {}): Place => ({
  id, name, category: 'thien-nhien', tier: 'goi-y', cluster: 'trung-tam', lngLat: [108, 12.6],
  durationMin, bestSlot: 'sang', why: 'w', tips: [], photos: [], sources: [], verifiedAt: '2026-12-01', ...extra,
});
const places = [mk('a', 'Điểm A', 75), mk('b', 'Điểm B'), mk('c', 'Điểm C', 230), mk('d', 'Điểm D'), mk('x', 'Điểm Xa', 30, { coordPrecision: 'xa' })];
const drive = () => 20;
const suggested: Record<DayLength, Plan> = {
  2: { ...emptyPlan(2), slots: { ...emptyPlan(2).slots, '1-sang': ['a'], '1-chieu': ['b', 'ghost-id'] } },
  2.5: emptyPlan(2.5),
  3: emptyPlan(3),
};
const planOf = (slots: Plan['slots'], extra: Partial<Plan> = {}): Plan => ({ ...emptyPlan(2), ...extra, slots: { ...emptyPlan(2).slots, ...slots } });

let latest: Plan;
let labels: string[];
function Harness({ initial, ...rest }: { initial: Plan } & Partial<PlanViewProps>) {
  const [plan, setPlan] = useState(initial);
  const [day, setDay] = useState<DayNumber>(rest.day ?? 1);
  latest = plan;
  return (
    <PlanView
      places={places}
      drive={drive}
      suggested={suggested}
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
      onChange={(next, label) => {
        labels.push(label);
        setPlan(next);
      }}
    />
  );
}
const show = (initial: Plan, rest: Partial<PlanViewProps> = {}) => {
  labels = [];
  return render(<Harness initial={initial} {...rest} />);
};
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const pickDays = (days: number) => {
  if (!screen.queryByRole('group', { name: 'Độ dài chuyến đi' })) click(/^Ngày đi và số ngày/);
  fireEvent.click(within(screen.getByRole('group', { name: 'Độ dài chuyến đi' })).getByRole('button', { name: `${days} ngày` }));
};
describe('the two "Ngày đi" boxes', () => {
  it('never show together: the date panel hides the "Đi ngày nào?" line', () => {
    show(planOf({ '1-sang': ['a'] }), { askDate: true });
    expect(screen.getByText('Đi ngày nào?')).toBeInTheDocument();
    click(/^Ngày đi và số ngày/);
    expect(screen.queryByText('Đi ngày nào?')).toBeNull();
    expect(screen.getAllByLabelText('Ngày đi')).toHaveLength(1);
    click(/^Ngày đi và số ngày/);
    expect(screen.getByText('Đi ngày nào?')).toBeInTheDocument();
  });
});
const sendLink = () => {
  click('Chia sẻ');
  click('Gửi link');
};
/** Mở mẫu thêm việc riêng của ngày đang xem rồi chọn buổi. */
const addOwn = (key: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Thêm việc riêng' }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Buổi' }), { target: { value: key } });
};
const handle = (name: string) => screen.getByRole('button', { name: `Sửa ${name}` });
const slot = (key: string) => document.querySelector<HTMLElement>(`[data-drop="${key}"]`)!;
const names = (key: string) => [...slot(key).querySelectorAll('.dong__ten')].map((e) => e.textContent);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('board', () => {
  it('writes a long leg in hours, like every other length of time', () => {
    show(planOf({ '1-sang': ['a'] }), { drive: () => 80 });
    expect(screen.getByText('1 giờ 20 lái từ Buôn Ma Thuột')).toBeInTheDocument();
  });

  it('shows times that agree with the duration, drive legs, order numbers and time left', () => {
    show(planOf({ '1-sang': ['a', 'b'] }));
    expect(screen.getByText('7:50–9:05')).toBeInTheDocument();
    expect(screen.getByText(/chơi 1 giờ 15/)).toBeInTheDocument();
    expect(screen.getByText('20 phút lái từ Buôn Ma Thuột')).toBeInTheDocument();
    expect(screen.getByText('20 phút lái từ Điểm A')).toBeInTheDocument();
    expect([...slot('1-sang').querySelectorAll('.moc')].map((e) => e.textContent)).toEqual(['1', '2']);
    // Cả ngày chỉ có buổi sáng nên tính luôn 20 phút về.
    expect(screen.getByText('còn 45 phút')).toBeInTheDocument();
    expect(screen.queryByText(/^Quá /)).toBeNull();
  });
  it('explains an overloaded slot in words with how much is over', () => {
    show(planOf({ '1-sang': ['c', 'a'] }));
    expect(screen.getByText('Quá 2 giờ 5.').closest('p')).toHaveTextContent('Các điểm và đường lái hết 6 giờ 5, buổi sáng chỉ có 4 giờ.');
  });
  it('shows one day at a time on a phone and switches with the day strips', () => {
    show(planOf({ '1-sang': ['a'], '2-sang': ['b'] }));
    expect(screen.queryByRole('button', { name: 'Điểm B' })).toBeNull();
    click(/^Ngày 2, 1 điểm, từ 7:30 tới 9:10/);
    expect(screen.getByRole('button', { name: 'Điểm B' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Điểm A' })).toBeNull();
  });
  it('shows all days side by side on a wide desktop panel', () => {
    show(planOf({ '1-sang': ['a'], '2-sang': ['b'] }), { desktop: true });
    click('Mở rộng');
    expect(screen.getByRole('button', { name: 'Điểm A' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Điểm B' })).toBeInTheDocument();
    click('Thu gọn');
    expect(screen.queryByRole('button', { name: 'Điểm B' })).toBeNull();
  });
  it('changing the number of days keeps pushed places under "Chưa xếp"', () => {
    show({ ...emptyPlan(3), slots: { '3-chieu': ['d'] } });
    pickDays(2);
    const section = screen.getByRole('heading', { name: 'Chưa xếp' }).closest('section')!;
    expect(within(section).getByText('Điểm D')).toBeInTheDocument();
    expect(labels).toEqual(['Đã đổi sang 2 ngày. 1 mục chuyển vào Chưa xếp.']);
  });
  it('sets the start time of a day', () => {
    show(planOf({ '1-sang': ['a'] }));
    const select = screen.getByRole('combobox', { name: 'Giờ xuất phát ngày 1' });
    expect(select).toHaveDisplayValue('Xuất phát 7:30');
    fireEvent.change(select, { target: { value: '420' } });
    expect(latest.dayStart).toEqual({ 1: 420 });
    expect(screen.getByText('7:20–8:35')).toBeInTheDocument();
  });
  it('opens a day in Google Maps without the places whose position is unsure', () => {
    show(planOf({ '1-sang': ['a', 'x'] }));
    const link = screen.getByRole('link', { name: 'Mở Google Maps ngày 1' });
    expect(decodeURIComponent(link.getAttribute('href')!)).toContain('waypoints=12.6,108&');
    expect(screen.getByText(/Đường đi bỏ qua Điểm Xa vì chưa rõ vị trí/)).toBeInTheDocument();
  });
  it('says when Google Maps cannot take every stop', () => {
    const many = Array.from({ length: 11 }, (_, i) => mk(`p${i}`, `Quán ${i}`, 10));
    show(planOf({ '1-sang': many.map((p) => p.id) }), { places: many });
    expect(screen.getByText(/2 điểm cuối của ngày 1/)).toBeInTheDocument();
  });
});

describe('hidden places kept in an old plan', () => {
  const list = [...places, mk('h', 'Quán Ẩn', 30, { hidden: true, unverified: true })];
  it('keeps the item as plain text with a note, unnumbered and out of directions', () => {
    show(planOf({ '1-sang': ['h', 'a'] }), { places: list });
    expect(names('1-sang')).toEqual(['Quán Ẩn', 'Điểm A']);
    expect(screen.queryByRole('button', { name: 'Quán Ẩn' })).toBeNull();
    expect(screen.getByText('Chưa xác minh còn hoạt động, nên đổi điểm khác')).toBeInTheDocument();
    expect([...slot('1-sang').querySelectorAll('.moc')].map((e) => e.textContent)).toEqual(['1']);
    const link = screen.getByRole('link', { name: 'Mở Google Maps ngày 1' });
    expect(decodeURIComponent(link.getAttribute('href')!)).not.toContain('|');
    fireEvent.click(handle('Quán Ẩn'));
    click('Xuống');
    expect(names('1-sang')).toEqual(['Điểm A', 'Quán Ẩn']);
    click('Bỏ khỏi lịch');
    expect(latest.slots['1-sang']).toEqual(['a']);
  });
});

describe('editing with buttons and keyboard', () => {
  it('moves down, to another slot through the slot picker, and removes', async () => {
    show(planOf({ '1-sang': ['a', 'b'] }));
    fireEvent.click(handle('Điểm A'));
    click('Xuống');
    expect(names('1-sang')).toEqual(['Điểm B', 'Điểm A']);
    click('Đổi buổi');
    fireEvent.click(screen.getByRole('button', { name: /^Ngày 2, buổi tối/ }));
    click('Chuyển sang Ngày 2, buổi tối');
    // Lớp đóng xong (Back) rồi mới chuyển.
    await waitFor(() => expect(latest.slots['2-toi']).toEqual(['a']));
    // Theo điểm sang ngày của nó.
    expect(names('2-toi')).toEqual(['Điểm A']);
    fireEvent.click(handle('Điểm A'));
    click('Bỏ khỏi lịch');
    expect(screen.queryByRole('button', { name: 'Điểm A' })).toBeNull();
    expect(labels).toEqual(['Đã đưa Điểm A xuống.', 'Đã chuyển Điểm A sang Ngày 2, buổi tối.', 'Đã bỏ Điểm A khỏi Ngày 2.']);
  });
  it('moves with the arrow keys on the handle and keeps the focus there', () => {
    show(planOf({ '1-sang': ['a', 'b'] }));
    handle('Điểm B').focus();
    fireEvent.keyDown(handle('Điểm B'), { key: 'ArrowDown' });
    expect(names('1-trua')).toEqual(['Điểm B']);
    expect(document.activeElement).toBe(handle('Điểm B'));
    fireEvent.keyDown(handle('Điểm B'), { key: 'ArrowDown' });
    expect(names('1-chieu')).toEqual(['Điểm B']);
    fireEvent.keyDown(handle('Điểm B'), { key: 'ArrowRight' });
    expect(latest.slots['2-chieu']).toEqual(['b']);
    expect(document.activeElement).toBe(handle('Điểm B'));
  });
});

describe('dragging safely', () => {
  const stack = (...els: Element[]) => Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => els });
  const press = (name: string, pointerId: number) => fireEvent.pointerDown(handle(name), { button: 0, pointerId, clientX: 10, clientY: 10 });
  const to = (type: 'pointerMove' | 'pointerUp' | 'pointerCancel', pointerId: number) =>
    act(() => void fireEvent[type](window, { pointerId, clientX: 10, clientY: 60 }));

  it('ignores what is hidden under the topmost element, such as below the toast or the tab bar', () => {
    show(planOf({ '1-sang': ['a'] }));
    stack(document.body, slot('1-toi'));
    press('Điểm A', 1);
    to('pointerMove', 1);
    to('pointerUp', 1);
    expect(labels).toEqual([]);
  });
  it('is not taken over or cancelled by a second finger', () => {
    show(planOf({ '1-sang': ['a', 'b'] }));
    stack(slot('1-toi'));
    press('Điểm A', 1);
    to('pointerMove', 1);
    press('Điểm B', 2);
    to('pointerCancel', 2);
    to('pointerUp', 1);
    expect(latest.slots['1-toi']).toEqual(['a']);
    expect(latest.slots['1-sang']).toEqual(['b']);
  });
  it('does not bring back an item removed while it was being dragged', () => {
    let setOuter: (p: Plan) => void = () => {};
    function Undoable() {
      const [plan, setPlan] = useState(planOf({ '1-sang': ['a'] }));
      setOuter = setPlan;
      return (
        <PlanView plan={plan} places={places} drive={drive} trial={false} desktop={false} day={1} onDay={() => {}}
          onChange={(next, label) => void (labels.push(label), setPlan(next))}
          onAccept={() => {}} onStartEmpty={() => {}} onPreviewDays={() => {}} onOpenPlace={() => {}} />
      );
    }
    labels = [];
    render(<Undoable />);
    stack(slot('1-toi'));
    press('Điểm A', 1);
    to('pointerMove', 1);
    act(() => setOuter(emptyPlan(2)));
    to('pointerUp', 1);
    expect(labels).toEqual([]);
  });
});

describe('own activity limit and undo button', () => {
  it('keeps the form and its text when no more own items fit', () => {
    const custom = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`c_${i}`, { title: `v${i}`, durationMin: 5 }]));
    show(planOf({ '1-sang': Object.keys(custom) }, { custom }));
    addOwn('1-toi');
    fireEvent.change(screen.getByRole('textbox', { name: 'Tên việc' }), { target: { value: 'Việc thứ 31' } });
    click('Thêm');
    expect(screen.getByRole('textbox', { name: 'Tên việc' })).toHaveValue('Việc thứ 31');
    expect(screen.getByRole('alert')).toHaveTextContent('Đã đủ 30 việc riêng');
  });
  it('offers it once a day, with the emptiest slot already chosen', () => {
    show(planOf({ '1-sang': ['a'] }));
    const picker = () => screen.getByRole('combobox', { name: 'Buổi' });
    click('Thêm việc riêng');
    expect(within(picker()).getAllByRole('option').map((o) => o.textContent)).toEqual(['sáng', 'trưa', 'chiều', 'tối']);
    expect(picker()).toHaveValue('1-chieu');
    fireEvent.change(screen.getByRole('textbox', { name: 'Tên việc' }), { target: { value: 'Ngủ' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Thời gian' }), { target: { value: '180' } });
    click('Thêm');
    expect(names('1-chieu')).toEqual(['Ngủ']);
    click('Thêm việc riêng');
    expect(picker()).toHaveValue('1-toi');
  });
  it('has an undo button in the header that says what it undoes', () => {
    const onUndo = vi.fn();
    const view = show(emptyPlan(2), { undoLabel: 'Đã bỏ Điểm A khỏi Ngày 1.', onUndo });
    click('Hoàn tác: Đã bỏ Điểm A khỏi Ngày 1.');
    expect(onUndo).toHaveBeenCalled();
    view.unmount();
    show(emptyPlan(2));
    expect(screen.getByRole('button', { name: 'Hoàn tác: chưa có gì để hoàn tác' })).toBeDisabled();
  });
  it('says that the suggestion also replaces the departure times', () => {
    show(planOf({ '1-toi': ['d'] }));
    click('Dùng lịch gợi ý');
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Giờ xuất phát');
  });
});

describe('dragging', () => {
  const drag = (name: string, over: Element | null) => {
    Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => (over ? [over] : []) });
    const h = handle(name);
    fireEvent.pointerDown(h, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(window, { clientX: 10, clientY: 60 });
    return h;
  };
  it('drops into another slot and says where it is going', () => {
    show(planOf({ '1-sang': ['a', 'b'] }));
    drag('Điểm A', slot('1-toi'));
    expect(screen.getByTestId('keo-bao')).toHaveTextContent('Đang kéo Điểm A. Thả vào Ngày 1, buổi tối, vị trí 1.');
    act(() => void fireEvent.pointerUp(window, { clientX: 10, clientY: 60 }));
    expect(latest.slots['1-toi']).toEqual(['a']);
    expect(labels).toEqual(['Đã chuyển Điểm A sang Ngày 1, buổi tối.']);
  });
  it('drops on a day strip to move to the same slot of that day', () => {
    show(planOf({ '1-chieu': ['a'] }));
    drag('Điểm A', document.querySelector('[data-drop-day="2"]'));
    fireEvent.pointerUp(window, { clientX: 10, clientY: 60 });
    expect(latest.slots['2-chieu']).toEqual(['a']);
  });
  it('takes the whole slot block as the drop zone, its title and buttons too', () => {
    show(planOf({ '1-sang': ['a'] }));
    drag('Điểm A', within(slot('1-toi').closest('.buoi') as HTMLElement).getByRole('heading', { name: 'Tối' }));
    fireEvent.pointerUp(window, { clientX: 10, clientY: 60 });
    expect(latest.slots['1-toi']).toEqual(['a']);
  });
  it('still opens the menu from the keyboard after a drag that sent no click', () => {
    show(planOf({ '1-sang': ['a'] }));
    drag('Điểm A', slot('1-toi'));
    fireEvent.pointerUp(window, { clientX: 10, clientY: 60 });
    fireEvent.click(handle('Điểm A'), { detail: 0 });
    expect(screen.getByRole('button', { name: 'Bỏ khỏi lịch' })).toBeInTheDocument();
  });
  it('does nothing when cancelled or when the finger did not move', () => {
    show(planOf({ '1-sang': ['a'] }));
    drag('Điểm A', slot('1-toi'));
    fireEvent.pointerCancel(window);
    fireEvent.pointerUp(window);
    fireEvent.pointerDown(handle('Điểm A'), { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(window, { clientX: 10, clientY: 12 });
    expect(labels).toEqual([]);
  });
});

describe('own activities and notes', () => {
  it('adds, notes, edits, moves and removes an own activity', () => {
    show(planOf({ '1-sang': ['a'] }));
    addOwn('1-chieu');
    fireEvent.change(screen.getByRole('textbox', { name: 'Tên việc' }), { target: { value: 'Ăn trưa' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Thời gian' }), { target: { value: '45' } });
    click('Thêm');
    expect(names('1-chieu')).toEqual(['Ăn trưa']);
    fireEvent.click(handle('Ăn trưa'));
    const note = screen.getByRole('textbox', { name: 'Ghi chú cho Ăn trưa' });
    fireEvent.change(note, { target: { value: 'Quán gần chợ' } });
    fireEvent.blur(note);
    expect(latest.notes.c_1).toBe('Quán gần chợ');
    expect(screen.getByText('Quán gần chợ', { selector: '.dong__ghi' })).toBeInTheDocument();
    click('Sửa tên, thời gian');
    fireEvent.change(screen.getByRole('textbox', { name: 'Tên việc' }), { target: { value: 'Ăn trưa muộn' } });
    click('Lưu');
    expect(names('1-chieu')).toEqual(['Ăn trưa muộn']);
    fireEvent.change(screen.getByRole('combobox', { name: 'Chuyển sang buổi' }), { target: { value: 'unscheduled' } });
    expect(latest.unscheduled).toEqual(['c_1']);
    fireEvent.click(handle('Ăn trưa muộn'));
    click('Bỏ khỏi lịch');
    expect(latest.custom).toEqual({});
  });
  it('saves a note that is still being typed when the menu closes', () => {
    show(planOf({ '1-sang': ['a'] }));
    fireEvent.click(handle('Điểm A'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Ghi chú cho Điểm A' }), { target: { value: 'mang áo' } });
    fireEvent.click(handle('Điểm A'));
    expect(latest.notes.a).toBe('mang áo');
  });
});

describe('suggestion, trial and sharing', () => {
  it('empty plan loads the suggestion without asking, dropping unknown ids', () => {
    show(emptyPlan(2));
    expect(screen.getByText(/Lịch trống/)).toBeInTheDocument();
    click('Dùng lịch gợi ý');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(latest.slots['1-chieu']).toEqual(['b']);
  });
  it('asks before replacing a plan that has something', () => {
    show(planOf({ '1-toi': ['d'] }));
    click('Dùng lịch gợi ý');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    click('Giữ lịch của mình');
    expect(latest.slots['1-toi']).toEqual(['d']);
    click('Dùng lịch gợi ý');
    click('Thay bằng lịch gợi ý');
    expect(latest.slots['1-toi']).toEqual([]);
    expect(labels).toEqual(['Đã thay bằng lịch gợi ý.']);
  });
  it('a trial offers to use it or start over, and previews other lengths', () => {
    const onAccept = vi.fn();
    const onStartEmpty = vi.fn();
    const onPreviewDays = vi.fn();
    show(suggested[2], { trial: true, onAccept, onStartEmpty, onPreviewDays });
    expect(screen.getByText('Đây là lịch gợi ý, chưa lưu.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dùng lịch gợi ý' })).toBeNull();
    click('Dùng lịch này');
    click('Tự xếp từ đầu');
    pickDays(3);
    expect(onAccept).toHaveBeenCalled();
    expect(onStartEmpty).toHaveBeenCalled();
    expect(onPreviewDays).toHaveBeenCalledWith(3);
    expect(labels).toEqual([]);
  });
  it('on a phone keeps the trial box to one line and one button, with building right under it', () => {
    const onBuild = vi.fn();
    show(suggested[2], { trial: true, onBuild });
    const box = screen.getByText('Đây là lịch gợi ý, chưa lưu.').closest('.thu')!;
    expect([...box.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Dùng lịch này']);
    click('Xếp lịch giúp mình');
    expect(onBuild).toHaveBeenCalled();
    expect(screen.getAllByRole('button', { name: 'Tự xếp từ đầu' })).toHaveLength(1);
  });
  it('on a wide panel leaves both choices in the trial box', () => {
    show(suggested[2], { trial: true, desktop: true });
    const box = screen.getByText('Đây là lịch gợi ý, chưa lưu.').closest('.thu')!;
    expect(box.querySelectorAll('button')).toHaveLength(2);
  });
  it('falls back to the clipboard, in a region that was already there', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    show(planOf({ '1-sang': ['a'] }));
    const regions = screen.getAllByRole('status');
    sendLink();
    const msg = await screen.findByText(/Đã sao chép/);
    expect(regions).toContain(msg.closest('[role="status"]'));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('#p='));
  });
  it('uses Web Share when available', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    show(planOf({ '1-sang': ['a'] }));
    sendLink();
    await screen.findByText(/Đã mở chia sẻ/);
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: expect.stringContaining('#p=') }));
  });
});

describe('share link left over', () => {
  it('is cleared, with its message, when the plan changes', async () => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('no')) }, configurable: true });
    show(planOf({ '1-sang': ['a'] }));
    sendLink();
    await screen.findByText(/Không tự sao chép được/);
    expect(screen.getByRole('textbox', { name: 'Link chia sẻ' })).toBeInTheDocument();
    pickDays(3);
    expect(screen.queryByText(/Không tự sao chép được/)).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Link chia sẻ' })).toBeNull();
  });
});

describe('real dates on the board', () => {
  it('names days with their date in headings and day strips', () => {
    show(planOf({ '1-sang': ['a'] }, { startDate: '2027-01-16' }));
    expect(screen.getByRole('heading', { level: 3, name: 'Ngày 1, thứ Bảy 16/1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Ngày 1, thứ Bảy 16\/1, 1 điểm/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ngày 2, Chủ nhật 17/1, trống' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Chọn ngày đi' })).toBeNull();
  });
  it('chooses the date from the header while there is none', () => {
    show(planOf({ '1-sang': ['a'] }));
    expect(screen.getByRole('heading', { level: 3, name: 'Ngày 1' })).toBeInTheDocument();
    click('Ngày đi và số ngày: 2 ngày');
    fireEvent.change(screen.getByLabelText('Ngày đi'), { target: { value: '2027-01-16' } });
    expect(latest.startDate).toBe('2027-01-16');
    expect(labels).toEqual(['Đã chọn ngày đi 16/1.']);
    expect(screen.getByRole('button', { name: 'Ngày đi và số ngày: 16–17/1' })).toBeInTheDocument();
  });
  it('flags a visit that falls on a closing day on the item itself', () => {
    const open = [{ days: [2, 3, 4, 5, 6, 0], from: '07:00', to: '17:00' }];
    show(planOf({ '1-sang': ['bao-tang-dak-lak', 'a'] }, { startDate: '2027-01-18' }), {
      places: [...places, mk('bao-tang-dak-lak', 'Bảo tàng Đắk Lắk', 60, { open })],
    });
    const item = document.querySelector('[data-item="bao-tang-dak-lak"]')!;
    expect(item).toHaveTextContent('Nghỉ thứ Hai. Đổi sang ngày khác mới vào được.');
    expect(screen.getAllByText('Nghỉ thứ Hai.')).toHaveLength(1);
  });
});

describe('focus and keyboard on the board', () => {
  const focused = (el: () => Element) => waitFor(() => expect(el()).toHaveFocus());
  const full = () => planOf({ '1-sang': ['a'] });

  it('asks before replacing: cancel is focused, Escape closes and focus goes back', async () => {
    show(full());
    const open = () => screen.getByRole('button', { name: 'Dùng lịch gợi ý' });
    fireEvent.click(open());
    await focused(() => screen.getByRole('button', { name: 'Giữ lịch của mình' }));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await focused(open);
    fireEvent.click(open());
    click('Giữ lịch của mình');
    await focused(open);
  });
  it('keeps focus on the board after filling an empty plan with the suggestion', async () => {
    show(emptyPlan(2));
    click('Dùng lịch gợi ý');
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
  });
  it('keeps focus after renaming an own item', async () => {
    show(planOf({ '1-sang': ['c_1'] }, { custom: { c_1: { title: 'Ăn', durationMin: 30 } } }));
    fireEvent.click(handle('Ăn'));
    click('Sửa tên, thời gian');
    click('Lưu');
    await focused(() => screen.getByRole('button', { name: 'Sửa tên, thời gian' }));
  });
  it('Escape closes the row menu and focuses its handle; inside a form it closes only the form', async () => {
    show(planOf({ '1-sang': ['c_1'] }, { custom: { c_1: { title: 'Ăn', durationMin: 30 } } }));
    fireEvent.click(handle('Ăn'));
    click('Sửa tên, thời gian');
    fireEvent.keyDown(screen.getByLabelText('Tên việc'), { key: 'Escape' });
    expect(screen.queryByLabelText('Tên việc')).toBeNull();
    expect(handle('Ăn')).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Bỏ khỏi lịch' }), { key: 'Escape' });
    expect(handle('Ăn')).toHaveAttribute('aria-expanded', 'false');
    await focused(() => handle('Ăn'));
  });
});

describe('fixed start time on the board', () => {
  const tour = mk('t', 'Tour Sáng', 180, { startsAt: '08:00' });
  const rows = (plan: Plan) => show(plan, { places: [...places, tour], drive: () => 50 });

  it('shows the tour hours and the wait', () => {
    rows(planOf({ '1-sang': ['t'] }, { dayStart: { 1: 420 } }));
    expect(screen.getByText('8:00–11:00')).toBeInTheDocument();
    expect(screen.getByText('đến 7:50, chờ 10 phút')).toBeInTheDocument();
  });
  it('warns when late, and when the tour sits outside the morning', () => {
    rows(planOf({ '1-sang': ['t'] }));
    expect(screen.getByText('Tour bắt đầu 8:00, đến 8:20 là trễ')).toBeInTheDocument();
    cleanup();
    rows(planOf({ '1-chieu': ['t'] }));
    expect(screen.getByText('Giờ ở đây chỉ tính cho tour sáng 8:00; muốn đi tour chiều thì hỏi khi đặt.')).toBeInTheDocument();
  });
});

describe('noon slot', () => {
  const noon = (day = 1) => document.querySelector(`[data-drop="${day}-trua"]`) as HTMLElement;

  it('says that noon is empty, with a link to what to eat when nothing is near', () => {
    const onOpenGuide = vi.fn();
    show(planOf({ '1-sang': ['a', 'b'] }), { onOpenGuide });
    expect(within(noon()).getByRole('heading', { name: 'Trưa' })).toBeInTheDocument();
    expect(noon()).toHaveTextContent('từ 11:00trống');
    expect(noon()).toHaveTextContent('Chưa có quán đã xác minh trên đường này.');
    const link = within(noon()).getByRole('link', { name: 'Ăn gì gần đây' });
    expect(link).toHaveAttribute('href', '#/cam-nang/an-gi');
    fireEvent.click(link);
    expect(onOpenGuide).toHaveBeenCalledWith('an-gi');
  });
  it('is a normal slot once something is in it', () => {
    show(planOf({ '1-trua': ['q'] }), { places: [...places, mk('q', 'Quán Cơm', 45, { category: 'an-uong' })] });
    expect(noon()).toHaveTextContent('từ 11:00');
    expect(noon()).not.toHaveTextContent('trống');
    expect(within(noon()).queryByRole('link', { name: 'Ăn gì gần đây' })).toBeNull();
  });
  it('shows the drive back under a morning-only day, with no missing-way-back note', () => {
    show(planOf({ '1-sang': ['a'] }));
    expect(screen.getByText('20 phút lái về Buôn Ma Thuột')).toBeInTheDocument();
    expect(screen.queryByText('Chưa tính đường về.')).toBeNull();
  });
});

describe('dropping outside a slot', () => {
  it('says nothing changed', () => {
    const onNotice = vi.fn();
    show(planOf({ '1-sang': ['a'] }), { onNotice });
    // Dưới ngón tay không phải buổi nào.
    Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => [document.body] });
    fireEvent.pointerDown(handle('Điểm A'), { clientX: 0, clientY: 0, pointerId: 1, button: 0 });
    fireEvent.pointerMove(window, { clientX: 40, clientY: 40, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: 40, clientY: 40, pointerId: 1 });
    expect(onNotice).toHaveBeenCalledWith('Chưa đổi gì. Thả vào một buổi.');
    expect(labels).toEqual([]);
  });
});

describe('chặng qua hồ trên lịch', () => {
  it('ghi đi gồm thuyền thay cho lái, và nói link đường cả ngày tới chỗ đón thuyền', () => {
    const board = { lngLat: [108.1785, 12.417] as [number, number], label: 'chỗ đón thuyền ở thị trấn Liên Sơn' };
    show(planOf({ '1-sang': ['t'] }), { places: [...places, mk('t', 'Trại', 45, { board })] });
    expect(screen.getByText('20 phút đi, gồm thuyền, từ Buôn Ma Thuột')).toBeInTheDocument();
    expect(screen.getByText('20 phút đi, gồm thuyền, về Buôn Ma Thuột')).toBeInTheDocument();
    expect(screen.getByText('Chỉ đường tới Trại dẫn đến chỗ đón thuyền ở thị trấn Liên Sơn (vị trí ước chừng).')).toBeInTheDocument();
  });
});
