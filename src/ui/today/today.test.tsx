// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addCustom, type Plan } from '../../lib/itinerary';
import { directionsUrl } from '../../lib/mapsLink';
import { driveOf, mk, planOf } from '../../lib/planFixtures';
import { TODAY_KEY } from '../../lib/storage';
import TodayView from './TodayView';
import { consequence, type Going } from './wording';

// Mọi chặng 20 phút, xuất phát 7:30: a 7:50–8:50, b 9:10–10:10, m 11:00–12:00, c 13:30–14:30, về 14:50.
const open = (to: string) => [{ from: '07:00', to }];
const places = [
  mk('a', { name: 'Cầu treo' }),
  mk('b', { name: 'Thác Dray', phone: '0262 123 456', open: open('17:00'), coordPrecision: 'duong' }),
  mk('m', { name: 'Quán trưa', category: 'an-uong' }),
  mk('c', { name: 'Bảo tàng' }),
  mk('d', { name: 'Hồ Lắk' }),
];
const drive = driveOf({}, 20);
const plan = planOf({ '1-sang': ['a', 'b'], '1-trua': ['m'], '1-chieu': ['c'], '2-sang': ['d'] }, 2, { startDate: '2027-01-16' });

let now = new Date(2027, 0, 16, 8, 20);
const setClock = (h: number, m: number, day = 16) => (now = new Date(2027, 0, day, h, m));
const clock = () => now;
const changes = vi.fn();
const openPlace = vi.fn();
const allTrip = vi.fn();

function Screen({ start = plan, list = places, readOnly }: { start?: Plan; list?: typeof places; readOnly?: boolean }) {
  const [p, setPlan] = useState(start);
  return (
    <TodayView
      plan={p}
      places={list}
      drive={drive}
      clock={clock}
      readOnly={readOnly}
      onChange={(next, label) => {
        changes(next, label);
        setPlan(next);
      }}
      onOpenPlace={openPlace}
      onAllTrip={allTrip}
    />
  );
}

const column = () => document.querySelector('.cot')!.textContent!;
const here = () => document.querySelector('.hn__o')?.textContent ?? '';
const directions = () => screen.getByRole('link', { name: 'Chỉ đường' });
const log = () => JSON.parse(localStorage.getItem(TODAY_KEY) ?? 'null');
const seed = (more: object = {}) => localStorage.setItem(TODAY_KEY, JSON.stringify({ date: '2027-01-16', done: [], ...more }));
/** Đang ở Cầu treo, đã bấm "Đã tới". */
const atA = () => seed({ at: 'a' });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const none = (name: string | RegExp) => expect(screen.queryByRole('button', { name })).toBeNull();
/** Ô tròn bỏ qua chạm ngay sau khi đổi nghĩa. */
const settle = () => act(() => void vi.advanceTimersByTime(600));
/** Bấm link rồi đợi việc ghi nhật ký (làm sau khi trình duyệt đã đi theo link). */
const press = (el: HTMLElement) => {
  fireEvent.click(el);
  act(() => void vi.advanceTimersByTime(1));
};
const tick = () => act(() => void vi.advanceTimersByTime(30_000));

beforeEach(() => {
  vi.useFakeTimers();
  setClock(8, 20);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
  changes.mockClear();
  openPlace.mockClear();
  allTrip.mockClear();
});

describe('the column', () => {
  it('at a stop: when to leave, how long left, the next place and a real link to it', () => {
    atA();
    render(<Screen />);
    expect(column()).toContain('Rời đi lúc8:50còn 30 phút nữa');
    expect(column()).toContain('Thác Dray');
    expect(column()).toContain('20 phút lái, tới khoảng 9:10');
    expect(column()).toContain('Mở tới 17:00');
    expect(column()).toContain('Vị trí gần đúng');
    expect(here()).toContain('Đang ở');
    expect(here()).toContain('Cầu treo');
    expect(here()).toContain('Ngày 1');
    const link = directions();
    expect(link).toHaveAttribute('href', directionsUrl(places[1]));
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(screen.getByRole('link', { name: 'Gọi' })).toHaveAttribute('href', 'tel:0262123456');
    expect(screen.getByRole('list').textContent).toMatch(/11:00Quán trưa13:30Bảo tàng/);
    none('Chưa đi');
    none('Chưa tới');
  });

  it('recounts while the screen stays open', () => {
    atA();
    render(<Screen />);
    setClock(8, 21);
    tick();
    expect(column()).toContain('còn 29 phút nữa');
  });

  it('time to go, under ten minutes late', () => {
    atA();
    setClock(8, 55);
    render(<Screen />);
    expect(column()).toContain('Tới giờ rồi8:50nên đi ngay');
    expect(document.querySelector('.hn__bao')).toBeNull();
  });

  it('a little over half an hour late: one sentence, nothing to drop', () => {
    atA();
    setClock(9, 23);
    render(<Screen />);
    expect(column()).toContain('Trễ so với lịch35 phútnên đi ngay');
    expect(document.querySelector('.hn__bao')!.textContent).toBe('Cứ đi tiếp thì tới Thác Dray lúc 9:45, vẫn kịp trước giờ đóng cửa 17:00.');
    none(/^Bỏ /);
  });

  it('45 minutes late: the consequence first, then one fix that can be applied', () => {
    atA();
    setClock(9, 35);
    render(<Screen />);
    expect(column()).toContain('Trễ so với lịch45 phútnên đi ngay');
    const box = document.querySelector('.hn__bao')!;
    expect(box.textContent).toContain('Cứ đi tiếp thì tới Thác Dray lúc 9:55, vẫn kịp trước giờ đóng cửa 17:00.');
    expect(box).not.toHaveClass('hn__bao--nang');
    fireEvent.click(button(/^Bỏ Thác Dray, kịp lại \d+ phút/));
    expect(screen.queryByText('Trễ so với lịch')).toBeNull();
    expect(changes).toHaveBeenCalledWith(expect.anything(), 'Đã bỏ Thác Dray khỏi Ngày 1.');
    expect(changes.mock.calls[0][0].slots['1-sang']).toEqual(['a']);
  });

  it('late enough to find it closed', () => {
    atA();
    setClock(9, 25);
    render(<Screen list={places.map((p) => (p.id === 'b' ? { ...p, open: open('09:30') } : p))} />);
    const box = document.querySelector('.hn__bao')!;
    expect(box.textContent).toContain('Tới Thác Dray lúc 9:45, đã đóng cửa.');
    expect(box).toHaveClass('hn__bao--nang');
    // Không nói hai lần, và vẫn có lối ra.
    expect(column()).not.toContain('đã đóng cửa');
    expect(button(/^Bỏ Thác Dray/)).toBeInTheDocument();
  });

  it('on time but the next place will be shut: still offers to skip it', () => {
    atA();
    render(<Screen list={places.map((p) => (p.id === 'b' ? { ...p, open: open('09:00') } : p))} />);
    expect(column()).toContain('Rời đi lúc');
    fireEvent.click(button('Bỏ Thác Dray'));
    expect(changes).toHaveBeenCalledWith(expect.anything(), 'Đã bỏ Thác Dray khỏi Ngày 1.');
  });

  it('not yet gone: the first stop stays ahead, late by real time, with "Đã tới"', () => {
    setClock(8, 0);
    render(<Screen />);
    expect(column()).toContain('Trễ so với lịch30 phútnên đi ngay');
    expect(here()).toContain('Điểm đầu');
    expect(here()).toContain('Cầu treo');
    expect(directions()).toHaveAttribute('href', directionsUrl(places[0]));
    none('Chưa đi');
    fireEvent.click(button('Đã tới Cầu treo'));
    expect(log()).toMatchObject({ done: [], at: 'a' });
    expect(here()).toContain('Đang ở');
  });

  it('on the road: stays "Đang tới" past the arrival time, the button reopens the same map', () => {
    setClock(7, 30);
    render(<Screen />);
    press(directions());
    expect(log()).toEqual({ date: '2027-01-16', done: [], to: 'a', leftAt: 450 });
    expect(column()).toContain('Tới nơi khoảng7:50đang trên đường');
    setClock(7, 55);
    tick();
    expect(column()).toContain('Tới nơi khoảng7:50tới rồi thì chạm ô tròn');
    expect(here()).toContain('Đang tới');
    expect(directions()).toHaveAttribute('href', directionsUrl(places[0]));
    // Hai mươi phút sau giờ tới thì coi như đã tới, và nói lại được.
    setClock(8, 10);
    tick();
    expect(here()).toContain('Đang ở');
    settle();
    fireEvent.click(button('Chưa tới'));
    expect(here()).toContain('Đang tới');
    expect(column()).toContain('Tới nơi khoảng8:20đang trên đường');
  });

  it('just arrived late at a stop: not told to rush, told how long there is', () => {
    seed({ at: 'a', leftAt: 480 }); // tới 8:20, giờ nên rời 8:50
    render(<Screen />);
    expect(column()).toContain('Rời đi lúc8:50còn 30 phút nữa');
    expect(document.querySelector('.hn__nhe')!.textContent).toBe(
      'Tới trễ 30 phút, ở đây còn 30 phút là kịp lịch. Ở đủ 1 giờ thì tới Thác Dray lúc 9:40.',
    );
    expect(document.querySelector('.hn__bao')).toBeNull();
  });

  it('rounds the arrival time to 5 minutes', () => {
    setClock(7, 33);
    render(<Screen />);
    press(directions());
    expect(column()).toContain('Tới nơi khoảng7:55');
    expect(column()).toContain('tới khoảng 7:55');
  });

  it('pressing Chỉ đường far too early only opens the map', () => {
    setClock(6, 30);
    render(<Screen />);
    press(directions());
    expect(log()).toBeNull();
  });

  it('after Chỉ đường: the stop is done, "Chưa đi" takes it back', () => {
    atA();
    render(<Screen />);
    press(directions());
    expect(column()).toContain('Tới nơi khoảng8:40đang trên đường');
    expect(here()).toContain('Đang tới');
    expect(button('Đã tới Thác Dray')).toBeInTheDocument();
    expect(log()).toEqual({ date: '2027-01-16', done: ['a'], from: 'a', to: 'b', leftAt: 500 });
    expect(screen.getByText('Đã xong Cầu treo.')).toBeInTheDocument();

    settle();
    fireEvent.click(button('Chưa đi'));
    expect(log()).toEqual({ date: '2027-01-16', done: [], at: 'a' });
    expect(here()).toContain('Đang ở');
    expect(column()).toContain('Rời đi lúc');
  });

  it('the "Đã xong" strip folds into a small line after 5 minutes', () => {
    atA();
    render(<Screen />);
    press(directions());
    const strip = () => document.querySelector('.hn__da')!.textContent;
    const line = () => document.querySelector('.hn__vua')?.textContent ?? '';
    expect(strip()).toBe('Đã xong Cầu treo.Hoàn tác');
    expect(line()).toBe('');
    setClock(8, 24);
    tick();
    expect(strip()).toContain('Đã xong');
    setClock(8, 25);
    tick();
    expect(strip()).toBe('');
    expect(line()).toBe('Vừa xong Cầu treo. Hoàn tác');
    // Cuối danh sách "Sau đó".
    expect(document.querySelector('.hn__sau')!.nextElementSibling).toHaveClass('hn__vua');
  });

  it('the strip folds as soon as something else happens', () => {
    atA();
    render(<Screen />);
    press(directions());
    settle();
    fireEvent.click(button('Đã tới Thác Dray'));
    expect(document.querySelector('.hn__da')!.textContent).toBe('');
    expect(document.querySelector('.hn__vua')!.textContent).toContain('Vừa xong Cầu treo.');
  });

  it('"Hoàn tác" for the stop just finished stays all day, and after a reload', () => {
    seed({ done: ['a'], leftAt: 495 });
    setClock(20, 0);
    render(<Screen />);
    expect(document.querySelector('.hn__vua')!.textContent).toContain('Vừa xong Cầu treo.');
    fireEvent.click(button('Hoàn tác'));
    expect(log()).toEqual({ date: '2027-01-16', done: [], at: 'a' });
    expect(here()).toContain('Đang ở');
    expect(here()).toContain('Cầu treo');
  });

  it('ignores a second tap on the circle right after it changed meaning', () => {
    atA();
    render(<Screen />);
    fireEvent.click(button('Đã xong Cầu treo'));
    expect(here()).toContain('Điểm kế');
    fireEvent.click(button('Đã tới Thác Dray'));
    expect(log().at).toBeUndefined();
    settle();
    fireEvent.click(button('Đã tới Thác Dray'));
    expect(log().at).toBe('b');
    expect(here()).toContain('Đang ở');
  });

  it('keeps working when the device refuses to save', () => {
    atA();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('private mode');
    });
    render(<Screen />);
    fireEvent.click(button('Đã xong Cầu treo'));
    expect(here()).toContain('Điểm kế');
    vi.restoreAllMocks();
    // Lưu được lại thì bản nhớ tạm không còn lấn bản đã lưu.
    settle();
    fireEvent.click(button('Đã tới Thác Dray'));
    expect(log().done).toEqual(['a']);
  });

  it('lists what I passed by under "Chưa ghé", and does not call the day finished', () => {
    seed({ done: ['c'], leftAt: 870 });
    setClock(14, 35);
    render(<Screen />);
    expect(column()).toContain('Hết điểm phía sau');
    expect(column()).not.toContain('Xong Ngày');
    expect(column()).toContain('Còn 3 điểm chưa ghé');
    expect(screen.getByRole('heading', { name: 'Chưa ghé' })).toBeInTheDocument();
    fireEvent.click(button('Quán trưa'));
    expect(openPlace).toHaveBeenCalledWith('m');
  });

  it('adding a stop before where I am does not move me', () => {
    seed({ done: ['a'], at: 'b' });
    setClock(9, 30);
    const edited = planOf({ ...plan.slots, '1-sang': ['a', 'd', 'b'], '2-sang': [] }, 2, { startDate: '2027-01-16' });
    render(<Screen start={edited} />);
    expect(here()).toContain('Thác Dray');
    expect(column()).toContain('Quán trưa');
    expect(document.querySelector('.hn__phai')!.textContent).toMatch(/Chưa ghé.*Hồ Lắk/);
  });

  it('a received plan is only looked at: no circle, nothing written, directions still open', () => {
    seed({ at: 'a' });
    const before = localStorage.getItem(TODAY_KEY);
    setClock(9, 25);
    render(<Screen readOnly />);
    none(/^Đã /);
    none(/^Bỏ /);
    press(directions());
    expect(localStorage.getItem(TODAY_KEY)).toBe(before);
  });

  it('an item of my own: the main button moves on instead of navigating', () => {
    const own = addCustom(planOf({ '1-sang': ['a'], '1-chieu': ['c'] }, 2, { startDate: '2027-01-16' }), '1-sang', {
      title: 'Ghé nhà bạn',
      durationMin: 60,
    });
    atA();
    render(<Screen start={own} />);
    expect(column()).toContain('Ghé nhà bạn');
    expect(column()).not.toContain('0 phút lái, tới');
    expect(screen.queryByRole('link', { name: 'Chỉ đường' })).toBeNull();
    fireEvent.click(button('Xong, xem điểm kế tiếp'));
    expect(here()).toContain('Ghé nhà bạn');
    fireEvent.click(button('Xong, xem điểm kế tiếp'));
    expect(column()).toContain('Bảo tàng');
    expect(directions()).toBeInTheDocument();
  });

  it('out of stops: home time, tomorrow, and directions home', () => {
    seed({ done: ['a', 'b', 'm', 'c'], leftAt: 870 });
    setClock(14, 35);
    render(<Screen />);
    expect(column()).toContain('Xong Ngày 114:50về tới Buôn Ma Thuột');
    expect(column()).toContain('Mai rời đi lúc 7:30, đi Hồ Lắk.');
    const home = screen.getByRole('link', { name: 'Chỉ đường về' });
    expect(home.getAttribute('href')).toContain('/maps/dir/?api=1&destination=12.67981,108.04466');
    expect(home.getAttribute('href')).toContain('dir_action=navigate');
    expect(screen.queryByRole('link', { name: 'Gọi' })).toBeNull();
  });

  it('at the last stop: the way home marks it done', () => {
    seed({ done: ['a', 'b', 'm'], at: 'c' });
    setClock(14, 0);
    render(<Screen />);
    expect(here()).toContain('Bảo tàng');
    press(screen.getByRole('link', { name: 'Chỉ đường về' }));
    expect(log().done).toEqual(['a', 'b', 'm', 'c']);
  });

  it('after midnight still shows the previous day, its heading and its arrival', () => {
    const late = planOf({ '1-toi': ['a', 'b', 'c'] }, 2, { startDate: '2027-01-16' });
    seed({ done: ['a'], to: 'b', from: 'a', leftAt: 1430 });
    setClock(0, 0, 17);
    render(<Screen start={late} />);
    expect(here()).toContain('Ngày 1');
    expect(here()).toContain('Đang tới');
    expect(column()).toContain('Tới nơi khoảng0:10');
    fireEvent.click(button('Đã tới Thác Dray'));
    expect(log()).toEqual({ date: '2027-01-16', done: ['a'], at: 'b', leftAt: -20 });
    expect(here()).toContain('Đang ở');
  });

  it('opens a place from the column', () => {
    render(<Screen />);
    fireEvent.click(screen.getByRole('button', { name: 'Thác Dray' }));
    expect(openPlace).toHaveBeenCalledWith('b');
  });
});

describe('vòng sửa 2', () => {
  const withB = (more: object) => places.map((p) => (p.id === 'b' ? { ...p, ...more } : p));
  const box = () => document.querySelector('.hn__bao');
  const focused = () => document.activeElement;

  it('on the road and overdue with nothing wrong: no yellow block, one arrival time', () => {
    seed({ done: ['a'], from: 'a', to: 'b', leftAt: 530 }); // tới 9:10
    setClock(9, 25);
    render(<Screen />);
    expect(column()).toContain('Tới nơi khoảng9:10');
    expect(column()).toContain('tới khoảng 9:10');
    expect(box()).toBeNull();
  });

  it('on the road with the place about to shut: the block and the column say the same time', () => {
    seed({ done: ['a'], from: 'a', to: 'b', leftAt: 540 }); // tới 9:20
    setClock(9, 35);
    render(<Screen list={withB({ open: open('10:00') })} />);
    expect(box()!.textContent).toContain('Cứ đi tiếp thì tới Thác Dray lúc 9:35, chỉ còn 25 phút trước giờ đóng cửa 10:00.');
    expect(column()).toContain('Tới nơi khoảng9:35');
    expect(column()).toContain('tới khoảng 9:35');
  });

  it('a double tap on "Chưa tới" does not also cancel the drive', () => {
    seed({ to: 'a', leftAt: 450 });
    setClock(8, 15);
    render(<Screen />);
    fireEvent.click(button('Chưa tới'));
    fireEvent.click(button('Chưa đi'));
    expect(log().to).toBe('a');
    settle();
    fireEvent.click(button('Chưa đi'));
    expect(log().to).toBeUndefined();
  });

  it('a later place that will shut is named in the bold line', () => {
    const list = [...places, mk('e', { name: 'Vườn', open: open('13:00') })].map((p) => (p.id === 'b' ? { ...p, durationMin: 90 } : p));
    const start = planOf({ '1-sang': ['a', 'b', 'd', 'e'] }, 2, { startDate: '2027-01-16' });
    atA();
    setClock(9, 30);
    render(<Screen start={start} list={list} />);
    expect(box()!.querySelector('b')!.textContent).toBe('Cứ đi tiếp thì tới Vườn lúc 13:00, đã đóng cửa 13:00.');
    expect(box()!.textContent).not.toContain('vẫn kịp');
    expect(box()!.textContent).toContain('để tới Vườn trước giờ đóng cửa');
  });

  it('"Chưa đi" brings back how long there is left at the stop', () => {
    seed({ at: 'a', leftAt: 480 });
    render(<Screen />);
    press(directions());
    settle();
    fireEvent.click(button('Chưa đi'));
    expect(document.querySelector('.hn__nhe')!.textContent).toContain('ở đây còn 30 phút là kịp lịch');
    expect(focused()).toBe(button('Đã xong Cầu treo'));
  });

  it('after "Hoàn tác" the keyboard focus lands on the circle', () => {
    atA();
    render(<Screen />);
    press(directions());
    fireEvent.click(button('Hoàn tác'));
    expect(focused()).toBe(button('Đã xong Cầu treo'));
    cleanup();
    seed({ done: ['a'], leftAt: 495 });
    setClock(20, 0);
    render(<Screen />);
    fireEvent.click(button('Hoàn tác'));
    expect(focused()).toBe(button('Đã xong Cầu treo'));
  });

  it('rounds the way home to 5 minutes', () => {
    seed({ done: ['a', 'b', 'm', 'c'], leftAt: 872 });
    setClock(14, 35);
    render(<Screen />);
    expect(column()).toContain('14:50về tới Buôn Ma Thuột');
  });

  it('early for the opening hour: a single, later leave time', () => {
    atA();
    setClock(8, 30);
    render(<Screen list={withB({ open: [{ from: '10:00', to: '17:00' }] })} />);
    expect(column()).toContain('Rời đi lúc9:40còn 1 giờ 10 nữa');
    expect(column()).toContain('tới khoảng 10:00');
    expect(column()).toContain('Mở lúc 10:00');
    expect(column()).not.toContain('là vừa');
    expect(screen.getByRole('list').textContent).toMatch(/^11:20Quán trưa/);
    expect(box()).toBeNull();
    none(/^Bỏ /);
  });
});

describe('consequence', () => {
  const view = (next: object) =>
    ({
      stops: [{ id: 'b' }, { id: 'z', projectedStartMin: 780 }],
      nextIndex: 0,
      onRoadEta: 560,
      nowMin: 540,
      nextOpen: next,
      savesFromClosing: true,
      rescues: 'z',
      closesAt: 780,
    }) as unknown as Going;

  it('on the road to a place not open yet, still names the later place that will shut', () => {
    const early = view({ state: 'dong', opensAt: 600, closedAllDay: false });
    expect(consequence(early, (id) => id).lead).toBe('Cứ đi tiếp thì tới z lúc 13:00, đã đóng cửa 13:00.');
  });

  it('a next place already shut comes first', () => {
    expect(consequence(view({ state: 'dong', closedAllDay: false }), (id) => id).lead).toBe('Tới b lúc 9:20, đã đóng cửa.');
  });
});

describe('the sentence and the button tell the same story', () => {
  const view = (more: object) =>
    ({
      stops: [{ id: 'b' }, { id: 'z', projectedStartMin: 780 }, { id: 't', projectedStartMin: 800 }],
      nextIndex: 0,
      onRoadEta: null,
      arriveMin: 560,
      nowMin: 540,
      nextOpen: null,
      ...more,
    }) as unknown as Going;
  const said = (more: object) => {
    const c = consequence(view({ nextIndex: 0, ...more }), (id) => id);
    return `${c.lead} ${c.rest}`.trim();
  };
  const shutting = { savesFromClosing: true, rescues: 'z', closesAt: 770, dropToCatchUp: 'b' };

  it('saving a place about to shut: names the place, even with a tour missed later', () => {
    expect(said({ ...shutting, tourMissed: { id: 't', at: 790 } })).toBe('Cứ đi tiếp thì tới z lúc 13:00, đã đóng cửa 12:50.');
  });

  it('a tour missed first is said first, then what the button saves', () => {
    expect(said({ ...shutting, tourMissed: { id: 'b', at: 540 } })).toBe('Cứ đi tiếp thì trễ tour lúc 9:00. Còn tới z lúc 13:00 thì đã đóng cửa 12:50.');
  });

  it('a drop made only for lateness does not claim to save the tour', () => {
    expect(said({ dropToCatchUp: 'z', rescues: 't', tourMissed: { id: 'b', at: 540 } })).toBe('Cứ đi tiếp thì trễ tour lúc 9:00. Các điểm sau cũng trễ theo.');
  });
});

describe('late for the sunset', () => {
  const list = [mk('x', { name: 'Thác Dray' }), mk('hh', { name: 'Quán Ngắm Chiều', category: 'ca-phe', goodFor: ['hoang-hon'], bestSlot: 'chieu' })];
  const start = planOf({ '1-chieu': ['x', 'hh'] }, 2, { startDate: '2027-01-16' });
  const box = (h: number, m: number) => {
    seed({ at: 'x' });
    setClock(h, m);
    render(<Screen start={start} list={list} />);
    return document.querySelector('.hn__bao p')!.textContent;
  };

  it('says the sun will be down on arrival', () => {
    expect(box(17, 50)).toMatch(/^Cứ đi tiếp thì tới Quán Ngắm Chiều lúc 18:10\. Tới nơi thì mặt trời đã lặn \(17:4\d\)\.$/);
  });
  it('says when it can still be caught, and does not offer to drop it', () => {
    expect(box(17, 10)).toMatch(/^Cứ đi tiếp thì tới Quán Ngắm Chiều lúc 17:30\. Vẫn kịp mặt trời lặn \(17:4\d\)\.$/);
    none(/^Bỏ Quán Ngắm Chiều/);
  });
});

describe('a missed tour', () => {
  it('is said in so many words', () => {
    const list = [mk('x', { name: 'Vườn', open: open('08:30') }), mk('t', { name: 'Voi', startsAt: '09:00' })];
    list[0].open = [{ from: '08:30', to: '17:00' }];
    setClock(7, 0);
    render(<Screen start={planOf({ '1-sang': ['x', 't'] }, 2, { startDate: '2027-01-16', dayStart: { 1: 420 } })} list={list} />);
    expect(document.querySelector('.hn__bao b')!.textContent).toBe('Cứ đi tiếp thì trễ tour lúc 9:00.');
    expect(button(/^Bỏ Vườn/).textContent).toContain('để kịp tour lúc 9:00');
  });
});

describe('còn trống', () => {
  const list = [
    mk('a', { name: 'Cầu treo', durationMin: 90 }),
    mk('n', { name: 'Cà Te', category: 'an-uong', meals: ['toi'], open: open('22:00') }),
    mk('g', { name: 'Vườn cà phê', open: open('22:00') }),
    mk('h', { name: 'Đã đóng', open: open('13:00') }),
  ];
  const start = planOf({ '1-chieu': ['a'], '1-toi': ['n'] }, 2, { startDate: '2027-01-16' });
  const free = () => document.querySelector('.hn__ranh');
  const atStop = () => {
    seed({ at: 'a', leftAt: 730 }); // tới 12:30
    setClock(12, 40);
  };

  it('says when the visit ends, how long is free, and what fits', () => {
    atStop();
    render(<Screen start={start} list={list} />);
    expect(free()!.querySelector('p')!.textContent).toBe('Chơi xong khoảng 14:00, còn trống 3 giờ 40 trước Cà Te.');
    expect(free()!.textContent).toContain('Vườn cà phê');
    expect(free()!.textContent).toContain('Lái thêm 20 phút, mở tới 22:00');
    expect(free()!.textContent).not.toContain('Đã đóng');
    // Dưới cột, cùng phía với "Sau đó".
    expect(free()!.closest('.hn__phai')).not.toBeNull();
    fireEvent.click(button(/^Vườn cà phê/));
    expect(openPlace).toHaveBeenCalledWith('g');
  });

  it('"Thêm" makes it the next stop, keeps the log, and moves focus to the column', () => {
    atStop();
    render(<Screen start={start} list={list} />);
    const before = localStorage.getItem(TODAY_KEY);
    fireEvent.click(button('Thêm Vườn cà phê vào lịch'));
    expect(changes).toHaveBeenCalledWith(expect.anything(), 'Đã thêm Vườn cà phê vào Ngày 1, buổi chiều.');
    expect(column()).toContain('Vườn cà phê');
    expect(localStorage.getItem(TODAY_KEY)).toBe(before);
    expect(document.activeElement).toBe(document.querySelector('.cot'));
  });

  it('just the free line when nothing fits', () => {
    atStop();
    render(<Screen start={start} list={list.filter((p) => p.id !== 'g')} />);
    expect(free()!.textContent).toBe('Chơi xong khoảng 14:00, còn trống 3 giờ 40 trước Cà Te.');
  });

  it('is not there on a received plan or in the preview', () => {
    atStop();
    render(<Screen start={start} list={list} readOnly />);
    expect(free()).toBeNull();
    cleanup();
    setClock(12, 40, 10);
    render(<Screen start={start} list={list} />);
    expect(free()).toBeNull();
  });

  it('says that going early is fine', () => {
    atStop();
    const open2 = list.map((p) => (p.id === 'n' ? { ...p, category: 'thien-nhien' as const, meals: undefined } : p));
    render(<Screen start={start} list={open2} />);
    expect(free()!.textContent).toContain('Đi sớm cũng được, Cà Te mở tới 22:00.');
    cleanup();
    render(<Screen start={start} list={open2.map((p) => (p.id === 'n' ? { ...p, open: undefined } : p))} />);
    expect(free()!.textContent).toContain('Đi sớm cũng được, nhưng chưa rõ giờ mở của Cà Te.');
    const hours = (from: string, to: string) => open2.map((p) => (p.id === 'n' ? { ...p, open: [{ from, to }] } : p));
    cleanup();
    render(<Screen start={start} list={hours('00:00', '00:00')} />);
    expect(free()!.textContent).toContain('Đi sớm cũng được, Cà Te mở cả ngày.');
    cleanup();
    render(<Screen start={start} list={hours('10:00', '02:00')} />);
    expect(free()!.textContent).toContain('Đi sớm cũng được, Cà Te mở tới 2:00.');
  });

  it('offers the whole list of that slot', () => {
    atStop();
    const more = vi.fn();
    render(<TodayView plan={start} places={list} drive={drive} clock={clock} onMore={more} onChange={changes} onOpenPlace={openPlace} onAllTrip={allTrip} />);
    fireEvent.click(button('Xem thêm gợi ý'));
    expect(more).toHaveBeenCalledWith('1-chieu');
  });
});

describe('outside the trip and other edges', () => {
  it('previews a day at departure time and switches days', () => {
    setClock(12, 0, 10);
    render(<Screen />);
    expect(screen.getByText('Chưa tới ngày đi.')).toBeInTheDocument();
    expect(screen.getByText(/Đang xem thử Ngày 1\./)).toBeInTheDocument();
    expect(column()).toContain('Rời đi lúc7:30giờ xuất phát');
    none(/^Đã /);
    press(directions());
    expect(log()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ngày 2' }));
    expect(column()).toContain('Hồ Lắk');
  });

  it('says the trip is over', () => {
    setClock(12, 0, 25);
    render(<Screen />);
    expect(screen.getByText('Chuyến đi xong rồi.')).toBeInTheDocument();
  });

  it('asks for the date when there is none', () => {
    render(<Screen start={{ ...plan, startDate: undefined }} />);
    expect(screen.getByText('Chọn ngày đi để màn này tự mở đúng hôm đó.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Chọn ngày đi'), { target: { value: '2027-01-16' } });
    expect(changes).toHaveBeenCalledWith(expect.objectContaining({ startDate: '2027-01-16' }), 'Đã chọn ngày đi 16/1.');
    expect(screen.queryByText(/xem thử/)).toBeNull();
  });

  it('says when a day is empty and opens it in the whole trip', () => {
    render(<Screen start={planOf({ '2-sang': ['d'] }, 2, { startDate: '2027-01-16' })} />);
    expect(screen.getByText('Hôm nay chưa có gì trong lịch')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mở Ngày 1 trong Cả chuyến' }));
    expect(allTrip).toHaveBeenCalledWith(1);
  });

  it('says when the signal is gone', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    render(<Screen />);
    expect(screen.getByText('Đang mất mạng. Lịch vẫn dùng được. Chỉ đường cần bản đồ Google đã tải sẵn.')).toBeInTheDocument();
  });
});
