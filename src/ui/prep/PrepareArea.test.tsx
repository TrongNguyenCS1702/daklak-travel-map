// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addToSlot, emptyPlan, removeFromPlan, type Plan } from '../../lib/itinerary';
import { PREP_KEY } from '../../lib/prep';
import PrepareArea from '../areas/PrepareArea';

const changed = vi.fn();
const openPlace = vi.fn();
const openGuide = vi.fn();
const openDay = vi.fn();
const fetcher = vi.fn();

const planWith = (startDate: string | undefined, ...ids: string[]): Plan => ({
  ...ids.reduce((p, id) => addToSlot(p, id, '1-sang'), emptyPlan(2.5)),
  startDate,
});
let setPlan: (p: Plan) => void;
function Harness({ start }: { start: Plan }) {
  const [plan, set] = useState(start);
  setPlan = set;
  return (
    <PrepareArea
      plan={plan}
      onChangePlan={(next, message) => {
        changed(next, message);
        set(next);
      }}
      onOpenPlace={openPlace}
      onOpenGuide={openGuide}
      onOpenDay={openDay}
    />
  );
}
const show = (plan = planWith(undefined)) => render(<Harness start={plan} />);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const section = (name: string) => within(screen.getByRole('region', { name }));
const answer = () =>
  new Response(
    JSON.stringify({
      daily: {
        time: ['2027-01-02'],
        weather_code: [2],
        temperature_2m_max: [27.4],
        temperature_2m_min: [18.6],
        precipitation_probability_max: [10],
      },
    }),
  );
const flush = () => act(async () => void (await vi.advanceTimersByTimeAsync(0)));

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-25T05:00:00Z') });
  vi.clearAllMocks();
  localStorage.clear();
  fetcher.mockImplementation(async () => answer());
  vi.stubGlobal('fetch', fetcher);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('dates and people', () => {
  it('invites a date and assumes none', () => {
    show();
    expect(screen.getByLabelText('Ngày đi')).toHaveValue('');
    expect(screen.getByText(/Chọn ngày đi để xem thời tiết/)).toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('writes the date to the plan and takes it away again', () => {
    show();
    type('Ngày đi', '2027-01-16');
    expect(changed.mock.lastCall![0].startDate).toBe('2027-01-16');
    expect(changed.mock.lastCall![1]).toBe('Đã chọn ngày đi 16/1');
    type('Ngày đi', '');
    expect('startDate' in changed.mock.lastCall![0]).toBe(false);
  });

  it('counts 1 to 20 people, two to begin with', () => {
    show();
    const people = () => screen.getByTestId('so-nguoi').textContent;
    expect(people()).toBe('2');
    click('Bớt một người');
    expect(changed.mock.lastCall![0].people).toBe(1);
    expect(button('Bớt một người')).toBeDisabled();
    for (let i = 0; i < 22; i++) click('Thêm một người');
    expect(people()).toBe('20');
    expect(button('Thêm một người')).toBeDisabled();
  });

  it('warns about the museum on a Monday and offers that day', () => {
    show(planWith('2027-01-18', 'bao-tang-dak-lak'));
    expect(screen.getByText(/Bảo tàng Đắk Lắk nghỉ thứ Hai/)).toBeInTheDocument();
    click('Xem lịch ngày 1');
    expect(openDay).toHaveBeenCalledWith(1);
  });
});

describe('weather', () => {
  it('shows the January climate and when the forecast starts', () => {
    show(planWith('2027-01-16'));
    expect(screen.getByText(/Có dự báo từ 7 giờ sáng ngày 1\/1/)).toBeInTheDocument();
    expect(screen.getByText(/Mùa khô/)).toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
    click('Thời tiết trong Cẩm nang');
    expect(openGuide).toHaveBeenCalledWith('thoi-tiet');
  });

  it('shows the forecast with its credit', async () => {
    show(planWith('2027-01-02'));
    await flush();
    expect(screen.getByText('Có mây, 19-27°C, khả năng mưa 10%')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open-Meteo' })).toHaveAttribute('href', 'https://open-meteo.com/');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('offers to try again after an error', async () => {
    fetcher.mockRejectedValueOnce(new Error('offline'));
    show(planWith('2027-01-02'));
    await flush();
    expect(screen.getByText(/Chưa tải được dự báo/)).toBeInTheDocument();
    click('Thử lại');
    await flush();
    expect(screen.getByText(/Có mây/)).toBeInTheDocument();
  });

  it('aborts when the area closes', async () => {
    fetcher.mockImplementation(() => new Promise(() => {}));
    const view = show(planWith('2027-01-02'));
    await flush();
    const signal: AbortSignal = fetcher.mock.calls[0][1].signal;
    view.unmount();
    expect(signal.aborted).toBe(true);
  });
});

describe('checklists', () => {
  const booking = () => section('Cần đặt trước');

  it('says the data stays on this device', () => {
    show();
    expect(screen.getByText('Phần này chỉ lưu trên máy bạn, không đi kèm link chia sẻ.')).toBeInTheDocument();
  });

  it('keeps a tick while its place leaves the plan and comes back', () => {
    const plan = planWith(undefined, 'yok-don-voi');
    show(plan);
    expect(booking().getByText('0 trên 4 việc')).toBeInTheDocument();
    fireEvent.click(booking().getByRole('checkbox', { name: 'Đặt tour voi Yok Đôn' }));
    expect(booking().getByText('1 trên 4 việc')).toBeInTheDocument();
    act(() => setPlan(removeFromPlan(plan, 'yok-don-voi')));
    expect(booking().getByText('0 trên 3 việc')).toBeInTheDocument();
    act(() => setPlan(plan));
    expect(booking().getByRole('checkbox', { name: 'Đặt tour voi Yok Đôn' })).toBeChecked();
    expect(booking().getByRole('link', { name: '0961 382 323' })).toHaveAttribute('href', 'tel:0961382323');
  });

  it('adds, renames, deletes and brings back own items', () => {
    show();
    type('Thêm đồ mang theo', '  Máy ảnh  ');
    fireEvent.submit(screen.getByLabelText('Thêm đồ mang theo').closest('form')!);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Máy ảnh' }));
    click('Sửa Máy ảnh');
    type('Tên mới', 'Máy ảnh phim');
    fireEvent.submit(screen.getByLabelText('Tên mới').closest('form')!);
    expect(screen.getByRole('checkbox', { name: 'Máy ảnh phim' })).toBeChecked();
    click('Xoá Máy ảnh phim');
    expect(screen.queryByRole('checkbox', { name: 'Máy ảnh phim' })).toBeNull();
    click('Hoàn tác');
    expect(screen.getByRole('checkbox', { name: 'Máy ảnh phim' })).toBeChecked();
    expect(JSON.parse(localStorage.getItem(PREP_KEY)!).items).toHaveLength(1);
  });

  it('keeps the undo offer for 8 seconds', () => {
    show();
    type('Thêm việc cần đặt', 'Gọi taxi');
    fireEvent.submit(screen.getByLabelText('Thêm việc cần đặt').closest('form')!);
    click('Xoá Gọi taxi');
    act(() => void vi.advanceTimersByTime(7900));
    expect(button('Hoàn tác')).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(200));
    expect(screen.queryByRole('button', { name: 'Hoàn tác' })).toBeNull();
  });
});

describe('budget', () => {
  const add = 'Thêm Tour voi Yok Đôn (nửa ngày)';
  const amount = () => screen.getByLabelText('Số tiền: Tour voi Yok Đôn (nửa ngày)');

  it('recomputes the tour when the head count changes, until a value is typed', () => {
    show(planWith(undefined, 'yok-don-voi'));
    click(add);
    click('Thêm một người');
    expect(amount()).toHaveValue('2.150.000đ');
    expect(screen.getByTestId('tong')).toHaveTextContent('2.150.000đ');
    expect(screen.getByTestId('moi-nguoi')).toHaveTextContent('khoảng 717.000đ');
    type('Số tiền: Tour voi Yok Đôn (nửa ngày)', '2tr');
    fireEvent.blur(amount());
    click('Thêm một người');
    expect(amount()).toHaveValue('2.000.000đ');
    expect(screen.getByTestId('moi-nguoi')).toHaveTextContent('500.000đ');
    expect(screen.getByTestId('moi-nguoi')).not.toHaveTextContent('khoảng');
  });

  it('leaves the amount empty when the source has no price for that many people', () => {
    show({ ...planWith(undefined, 'yok-don-voi'), people: 10 });
    click(add);
    expect(amount()).toHaveValue('6.700.000đ');
    click('Thêm một người');
    expect(amount()).toHaveValue('');
    expect(screen.getByTestId('tong')).toHaveTextContent('0đ');
    expect(screen.getByText(/Nguồn chỉ có giá tới 10 người/)).toBeInTheDocument();
  });

  it('totals typed rows and splits them', () => {
    show();
    click('Thêm khoản');
    type('Tên khoản 1', 'Xe');
    type('Số tiền: Xe', '600k');
    fireEvent.blur(screen.getByLabelText('Số tiền: Xe'));
    expect(screen.getByLabelText('Số tiền: Xe')).toHaveValue('600.000đ');
    click('Thêm khoản');
    type('Tên khoản 2', 'Vé');
    type('Số tiền: Vé', '60.000');
    type('Cách tính: Vé', 'moi');
    expect(screen.getByTestId('tong')).toHaveTextContent('720.000đ');
    expect(screen.getByTestId('moi-nguoi')).toHaveTextContent('360.000đ');
  });

  it('flags an amount it cannot read and counts missing rows', () => {
    show();
    click('Thêm khoản');
    type('Số tiền: khoản 1', 'nhiều');
    fireEvent.blur(screen.getByLabelText('Số tiền: khoản 1'));
    expect(screen.getByText(/Chưa hiểu số này/)).toBeInTheDocument();
    expect(screen.getByText('Mới có 0 trong 1 khoản. Điền thêm để ra tổng gần đúng.')).toBeInTheDocument();
  });

  it('adds a sourced suggestion only when tapped, and undoes a delete', () => {
    show(planWith(undefined, 'yok-don-voi'));
    expect(screen.getByTestId('tong')).toHaveTextContent('0đ');
    click('Thêm Tour voi Yok Đôn (nửa ngày)');
    expect(screen.getByTestId('tong')).toHaveTextContent('1.500.000đ');
    expect(screen.queryByRole('button', { name: 'Thêm Tour voi Yok Đôn (nửa ngày)' })).toBeNull();
    click('Thêm Thuê ô tô tự lái (1 ngày)');
    expect(screen.getByLabelText('Số tiền: Thuê ô tô tự lái (1 ngày)')).toHaveValue('');
    click('Xoá khoản Tour voi Yok Đôn (nửa ngày)');
    expect(screen.getByTestId('tong')).toHaveTextContent('0đ');
    click('Hoàn tác');
    expect(screen.getByTestId('tong')).toHaveTextContent('1.500.000đ');
  });
});

describe('rows: order and switching how an automatic price counts', () => {
  const money = () => screen.getByLabelText(/^Số tiền: /);
  const per = () => screen.getByLabelText(/^Cách tính: /);

  it('has the delete button after the amount, the order it is seen in', () => {
    show();
    click('Thêm khoản');
    const remove = button('Xoá khoản 1');
    expect(money().compareDocumentPosition(remove) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('keeps the group total when a tour goes to per person and stops following the head count', () => {
    show({ ...planWith(undefined, 'yok-don-voi'), people: 3 });
    click('Thêm Tour voi Yok Đôn (nửa ngày)');
    expect(screen.getByTestId('tong')).toHaveTextContent('2.150.000đ');
    fireEvent.change(per(), { target: { value: 'moi' } });
    expect(money()).toHaveValue('717.000đ');
    expect(screen.getByTestId('tong')).toHaveTextContent('2.151.000đ');
    click('Thêm một người');
    expect(money()).toHaveValue('717.000đ');
  });
  it('keeps the group total when an automatic per person price goes to the group', () => {
    show({ ...planWith(undefined, 'yok-don-voi'), people: 3 });
    click('Thêm Vé vào vườn Yok Đôn');
    fireEvent.change(per(), { target: { value: 'chia' } });
    expect(money()).toHaveValue('180.000đ');
    expect(screen.getByTestId('tong')).toHaveTextContent('180.000đ');
  });
  it('leaves a typed amount as it is', () => {
    show();
    click('Thêm khoản');
    type('Số tiền: khoản 1', '100k');
    fireEvent.change(per(), { target: { value: 'moi' } });
    expect(screen.getByTestId('tong')).toHaveTextContent('200.000đ');
  });
});

describe('a refused change', () => {
  it('puts the date box back to what the plan says', () => {
    render(
      <PrepareArea plan={planWith(undefined)} onChangePlan={() => false} onOpenPlace={openPlace} onOpenGuide={openGuide} onOpenDay={openDay} />,
    );
    type('Ngày đi', '2027-01-16');
    expect(screen.getByLabelText('Ngày đi')).toHaveValue('');
  });
});
