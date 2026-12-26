// @vitest-environment jsdom
/** Trễ tour chạy đúng giờ: gọi báo được ngay, và chỉ mời chuyển sang chiều khi có nguồn. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PLACES } from '../../data/places';
import { driveOf, mk, planOf } from '../../lib/planFixtures';
import type { Plan } from '../../lib/itinerary';
import { TODAY_KEY } from '../../lib/storage';
import { startNote } from '../../lib/timeline';
import TodayView from './TodayView';

const voi = { startsAt: '08:00', phone: '0961 382 323', durationMin: 180, open: [{ from: '08:00', to: '16:30' }] };
const places = [mk('voi', { ...voi, name: 'Tour voi', afternoonAt: '13:30' }), mk('b', { name: 'Thác Dray' })];
const plan = planOf({ '1-sang': ['voi'], '1-chieu': ['b'] }, 2, { startDate: '2027-01-16' });
const changes = vi.fn<(plan: Plan, label: string) => void>();
const show = (h: number, m: number, list = places) => {
  localStorage.setItem(TODAY_KEY, JSON.stringify({ date: '2027-01-16', done: [], hoi: true }));
  render(
    <TodayView plan={plan} places={list} drive={driveOf({}, 60)} clock={() => new Date(2027, 0, 16, h, m)}
      onChange={changes} onOpenPlace={() => {}} onAllTrip={() => {}} />,
  );
};
const text = () => document.querySelector('.hn')!.textContent!;

beforeEach(() => {
  localStorage.clear();
  changes.mockClear();
});
afterEach(cleanup);

it('says when the tour starts, not when the park closes', () => {
  show(6, 0);
  expect(text()).toContain('Tour bắt đầu lúc 8:00');
  expect(text()).not.toContain('Mở tới');
  expect(screen.queryByRole('link', { name: 'Gọi báo trễ' })).toBeNull();
});

it('late for the tour: one call button and a move to the afternoon', () => {
  show(8, 40);
  expect(screen.getByRole('link', { name: 'Gọi báo trễ' }).getAttribute('href')).toBe('tel:0961382323');
  expect(screen.queryByRole('link', { name: 'Gọi' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^Chuyển tour sang chiều/ }));
  expect(changes.mock.calls[0][0].slots).toMatchObject({ '1-sang': [], '1-chieu': ['voi', 'b'] });
});

it('offers no afternoon move without a source, only a question to ask', () => {
  show(8, 40, [mk('voi', { ...voi, name: 'Tour voi' }), places[1]]);
  expect(screen.queryByRole('button', { name: /Chuyển tour/ })).toBeNull();
  expect(text()).toContain('Gọi hỏi còn suất chiều không.');
});

it('offers no afternoon move once the afternoon tour cannot be reached', () => {
  show(13, 0);
  expect(screen.queryByRole('button', { name: /Chuyển tour/ })).toBeNull();
});

it('once moved, the board no longer says the times are for the morning tour', () => {
  const t = { id: 'voi', arriveMin: 810, startMin: 810, leaveMin: 990, driveMin: 60 };
  expect(startNote(places[0], '1-chieu', t)).toEqual({ text: 'Tour chiều bắt đầu 13:30, gọi hỏi còn suất.', warn: false });
});

it('the elephant tour carries the park hotline and its sourced afternoon time', () => {
  expect(PLACES.find((p) => p.id === 'yok-don-voi')).toMatchObject({ phone: '0961 382 323', afternoonAt: '13:30' });
});

it('names the real tour time even when the plan itself already arrives late', () => {
  show(8, 40);
  expect(text()).toContain('trễ tour lúc 8:00');
});

it('a tour moved to the afternoon still runs at a fixed time', () => {
  localStorage.setItem(TODAY_KEY, JSON.stringify({ date: '2027-01-16', done: [], hoi: true }));
  const moved = planOf({ '1-chieu': ['voi', 'b'] }, 2, { startDate: '2027-01-16' });
  render(
    <TodayView plan={moved} places={places} drive={driveOf({}, 60)} clock={() => new Date(2027, 0, 16, 14, 30)}
      onChange={changes} onOpenPlace={() => {}} onAllTrip={() => {}} />,
  );
  expect(text()).toContain('trễ tour lúc 13:30');
  expect(text()).not.toContain('trước giờ đóng cửa');
  expect(screen.getByRole('link', { name: 'Gọi báo trễ' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Chuyển tour/ })).toBeNull();
});
