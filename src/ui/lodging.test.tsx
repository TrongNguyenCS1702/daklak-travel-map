// @vitest-environment jsdom
/** Đêm ngủ ở trại hồ Lắk: bảng lịch và màn Hôm nay nói đúng đi từ đâu, về đâu. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PLACES } from '../data/places';
import { emptyPlan, type Plan } from '../lib/itinerary';
import { directionsUrl } from '../lib/mapsLink';
import { TODAY_KEY } from '../lib/storage';
import PlanView from './plan/PlanView';
import TodayView from './today/TodayView';

const CAMP = 'lak-tented-camp';
const camp = PLACES.find((p) => p.id === CAMP)!;
const plan = (slots: Plan['slots']): Plan => ({ ...emptyPlan(2), slots: { ...emptyPlan(2).slots, ...slots }, startDate: '2027-01-16' });
const lak = plan({ '1-chieu': ['ho-lak'], '1-toi': [CAMP], '2-sang': ['buon-jun'] });

const today = (p: Plan, at: string, log?: object) => {
  if (log) localStorage.setItem(TODAY_KEY, JSON.stringify({ date: '2027-01-16', done: [], ...log }));
  render(<TodayView plan={p} places={PLACES} clock={() => new Date(at)} onChange={() => {}} onOpenPlace={() => {}} onAllTrip={() => {}} />);
};
const column = () => document.querySelector('.cot')!.textContent!;

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it('arriving at the camp ends the day there, with no way home', () => {
  today(lak, '2027-01-16T18:20:00', { done: ['ho-lak'], at: CAMP, leftAt: 1050 });
  expect(column()).toContain(`Nghỉ ở ${camp.name}`);
  expect(column()).toContain('Mai rời đi lúc');
  expect(column()).not.toContain('Buôn Ma Thuột');
  expect(screen.queryByRole('link', { name: 'Chỉ đường về' })).toBeNull();
});

it('after dinner elsewhere the way home leads to the camp', () => {
  const p = plan({ '1-chieu': [CAMP], '1-toi': ['y-lak-restaurant'] });
  today(p, '2027-01-16T19:30:00', { done: [CAMP], at: 'y-lak-restaurant', leftAt: 1080 });
  expect(column()).toContain(`về tới ${camp.name}`);
  expect(screen.getByRole('link', { name: 'Chỉ đường về' }).getAttribute('href')).toBe(directionsUrl(camp));
});

it('previews the second day as leaving from the camp', () => {
  today(lak, '2027-01-10T06:00:00');
  fireEvent.click(screen.getByRole('button', { name: /Ngày 2/ }));
  expect(document.querySelector('.hn__o')!.textContent).toContain(`Xuất phát từ ${camp.name}`);
});

it('the board says where the second day starts and does not send day one back to town', () => {
  render(
    <PlanView
      plan={lak} places={PLACES} day={2} onDay={() => {}} trial={false} desktop={false}
      onAccept={() => {}} onStartEmpty={() => {}} onPreviewDays={() => {}} onOpenPlace={() => {}}
      undoLabel={null} onUndo={() => {}} onChange={() => {}}
    />,
  );
  expect(document.body.textContent).toContain(`từ ${camp.name}`);
  expect(document.body.textContent).toContain('về Buôn Ma Thuột');
  cleanup();
  render(
    <PlanView
      plan={lak} places={PLACES} day={1} onDay={() => {}} trial={false} desktop={false}
      onAccept={() => {}} onStartEmpty={() => {}} onPreviewDays={() => {}} onOpenPlace={() => {}}
      undoLabel={null} onUndo={() => {}} onChange={() => {}}
    />,
  );
  expect(document.querySelector('.buoi__ve')).toBeNull();
  expect(screen.getByRole('link', { name: 'Mở Google Maps ngày 1' }).getAttribute('href')).toContain('destination=12.4');
});

it('warns about the boat when the next stop is across the water', () => {
  today(lak, '2027-01-16T17:00:00', { done: [], at: 'ho-lak', leftAt: 700 });
  expect(column()).toMatch(/phút đi, gồm thuyền, tới khoảng/);
  expect(column()).toContain(`Nút Chỉ đường dẫn đến ${camp.board!.label} (vị trí ước chừng)`);
  cleanup();
  localStorage.clear();
  today(lak, '2027-01-17T07:00:00');
  expect(column()).toMatch(/phút đi, gồm thuyền, tới khoảng/);
  expect(column()).not.toContain('Nút Chỉ đường dẫn đến');
});

it('lets a long lodging name wrap inside the cap', () => {
  today(lak, '2027-01-16T18:20:00', { done: ['ho-lak'], at: CAMP, leftAt: 1050 });
  expect(document.querySelector('.cot__gio')!.className).toContain('cot__gio--cho');
});
