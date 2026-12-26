// @vitest-environment jsdom
/** Mở giữa ngày mà chưa bấm gì: bày điểm đúng giờ theo lịch, danh sách "đang ở đâu" nằm sau một nút. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { driveOf, mk, planOf } from '../../lib/planFixtures';
import { TODAY_KEY } from '../../lib/storage';
import TodayView from './TodayView';

// Mọi chặng 20 phút, xuất phát 7:30: a 7:50–8:50, b 9:10–10:10, c 13:30–14:30.
const places = [mk('a', { name: 'Cầu treo' }), mk('b', { name: 'Thác Dray' }), mk('c', { name: 'Bảo tàng' })];
const plan = planOf({ '1-sang': ['a', 'b'], '1-chieu': ['c'] }, 2, { startDate: '2027-01-16' });
const show = (h: number, m = 0, readOnly = false) => {
  cleanup();
  render(
    <TodayView plan={plan} places={places} drive={driveOf({}, 20)} clock={() => new Date(2027, 0, 16, h, m)} readOnly={readOnly}
      onChange={() => {}} onOpenPlace={() => {}} onAllTrip={() => {}} />,
  );
};
const text = () => document.querySelector('.hn')!.textContent!;
const log = () => JSON.parse(localStorage.getItem(TODAY_KEY) ?? 'null');
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const ELSEWHERE = 'Bạn đang ở chỗ khác?';
const asks = () => screen.queryByRole('button', { name: ELSEWHERE }) !== null;
/** Mở danh sách rồi trả lời. */
const reply = (name: string) => {
  press(ELSEWHERE);
  press(name);
};
const column = () => document.querySelector('.cot')?.textContent ?? '';
const choices = () => [...document.querySelectorAll('.hn__hoi button')].map((b) => b.getAttribute('aria-label') ?? b.textContent);

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it('answers first: the stop of the hour as planned, never how late, with directions ready', () => {
  show(14);
  expect(text()).not.toMatch(/trễ/i);
  expect(text()).not.toContain('nên đi ngay');
  expect(document.querySelector('.hn__o')!.textContent).toContain('Điểm kế Bảo tàng');
  expect(column()).toContain('Rời đi lúc13:10theo lịch');
  expect(screen.getByRole('link', { name: 'Chỉ đường' })).toBeInTheDocument();
  expect(text()).not.toContain('Bạn đang ở đâu?');
  expect(log()).toBeNull();
});

it('opens the list of answers under the card, best guess first', () => {
  show(14);
  expect(screen.getByRole('button', { name: ELSEWHERE })).toHaveAttribute('aria-expanded', 'false');
  press(ELSEWHERE);
  expect(text()).toContain('Bạn đang ở đâu?');
  expect(choices()).toEqual([
    'Chưa đi đâu cả', 'Đang ở Bảo tàng', 'Đang trên đường tới Bảo tàng',
    'Đang ở Cầu treo', 'Đang trên đường tới Cầu treo', 'Đang ở Thác Dray', 'Đang trên đường tới Thác Dray',
  ]);
  expect(screen.getByRole('button', { name: 'Đang ở Bảo tàng' }).className).toContain('btn--primary');
  press(ELSEWHERE);
  expect(text()).not.toContain('Bạn đang ở đâu?');
});

it('"Chỉ đường" on the card means on the way there, the circle means being there', async () => {
  show(14);
  fireEvent.click(screen.getByRole('link', { name: 'Chỉ đường' }));
  await waitFor(() => expect(log()).toMatchObject({ to: 'c', qua: ['a', 'b'], hoi: true, leftAt: 840 }));
  expect(column()).toContain('Tới nơi khoảng14:20');
  expect(asks()).toBe(false);
  press('Hoàn tác câu trả lời');
  expect(asks()).toBe(true);
  press('Đã tới Bảo tàng');
  expect(log()).toMatchObject({ at: 'c', qua: ['a', 'b'] });
});

it('does not ask under an hour late, or when the trip is only being looked at', () => {
  show(8, 25);
  expect(asks()).toBe(false);
  show(14, 0, true);
  expect(asks()).toBe(false);
});

it('"Đang ở" counts the earlier stops as behind without saying they were visited, and can be undone', () => {
  show(9, 30);
  reply('Đang ở Thác Dray');
  expect(document.querySelector('.hn__o')!.textContent).toContain('Đang ở Thác Dray');
  expect(log()).toMatchObject({ done: [], qua: ['a'], at: 'b' });
  expect(text()).toContain('Trước đó');
  expect(text()).not.toContain('Chưa ghé');
  expect(text()).not.toContain('Đã xong Cầu treo.');
  expect(column()).toContain('Bảo tàng');
  press('Hoàn tác câu trả lời');
  expect(asks()).toBe(true);
});

it('keeps the earlier stops behind after finishing the chosen one', () => {
  show(9, 30);
  reply('Đang ở Thác Dray');
  show(9, 40); // ô tròn vừa đổi nghĩa thì nghỉ một nhịp, chống chạm đúp
  press('Đã xong Thác Dray');
  expect(log()).toMatchObject({ done: ['b'], qua: ['a'] });
  expect(column()).toContain('Bảo tàng');
  expect(text()).not.toContain('Chưa ghé');
});

it('"đang trên đường tới" times the arrival from now', () => {
  show(14);
  reply('Đang trên đường tới Bảo tàng');
  expect(column()).toContain('Tới nơi khoảng14:20');
  expect(log()).toMatchObject({ to: 'c', qua: ['a', 'b'] });
});

it('"Chưa đi đâu cả" shows the late screen and does not ask again that day', () => {
  show(14);
  reply('Chưa đi đâu cả');
  expect(column()).toContain('Trễ so với lịch');
  show(15);
  expect(asks()).toBe(false);
});

it('still offers to take the answer back after a reload, until something is done', () => {
  show(14);
  reply('Chưa đi đâu cả');
  show(14, 5);
  expect(text()).toContain('Bạn chưa đi đâu cả.');
  press('Hoàn tác câu trả lời');
  expect(asks()).toBe(true);
  reply('Đang ở Thác Dray');
  show(14, 10);
  expect(text()).toContain('Tính từ Thác Dray.');
  press('Đã xong Thác Dray');
  expect(text()).not.toContain('Tính từ Thác Dray.');
});

it('a shared plan shows the stop of the hour with its scheduled time, never how late you are', () => {
  show(14, 0, true);
  expect(text()).not.toContain('Trễ');
  expect(text()).not.toContain('nên đi ngay');
  expect(column()).toContain('Rời đi lúc13:10theo lịch');
  expect(column()).toContain('Bảo tàng');
  expect(column()).toContain('tới khoảng 13:30');
  expect(document.querySelector('.hn__o')!.textContent).toContain('Điểm kế Bảo tàng');
  show(23, 0, true);
  expect(text()).not.toContain('Trễ');
});
