// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PLACES } from '../../data/places';
import { notIncluded, planCosts } from '../../lib/budget';
import { addCustom, addToSlot, emptyPlan, removeFromPlan, type Plan } from '../../lib/itinerary';
import { PREP_KEY, readPrep } from '../../lib/prep';
import { FOLD_KEY } from './folds';
import PrepareArea from '../areas/PrepareArea';

const planWith = (startDate: string | undefined, ...ids: string[]): Plan => ({
  ...ids.reduce((p, id) => addToSlot(p, id, '1-sang'), emptyPlan(2.5)),
  startDate,
});
let setPlan: (p: Plan) => void;
function Harness({ start }: { start: Plan }) {
  const [plan, set] = useState(start);
  setPlan = set;
  return <PrepareArea plan={plan} onChangePlan={set} onOpenPlace={() => {}} onOpenGuide={() => {}} onOpenDay={() => {}} />;
}
const show = (plan = planWith(undefined)) => render(<Harness start={plan} />);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const names = () => screen.queryAllByLabelText(/^Tên khoản/).map((x) => (x as HTMLInputElement).value);
const total = () => screen.getByTestId('tong');
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  localStorage.clear();
  sessionStorage.setItem(FOLD_KEY, JSON.stringify({ phi: true }));
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}')));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('costs filled from the plan', () => {
  it('adds tickets for the planned places by itself and follows the plan', () => {
    const plan = planWith(undefined, 'bao-tang-dak-lak', 'cau-treo-buon-don');
    show(plan);
    expect(names()).toEqual(['Vé Bảo tàng Đắk Lắk', 'Vé cổng cầu treo Buôn Đôn']);
    expect(total()).toHaveTextContent('Khoảng 140.000–160.000đ');
    act(() => setPlan(removeFromPlan(plan, 'cau-treo-buon-don')));
    expect(names()).toEqual(['Vé Bảo tàng Đắk Lắk']);
  });

  it('names the planned places that have no price', () => {
    show(planWith(undefined, 'bun-do-thu', 'chua-sac-tu'));
    // Chùa miễn phí thì không thiếu giá.
    expect(screen.getByText(/^Chưa có giá:/)).toHaveTextContent('Bún đỏ Thu');
    expect(screen.getByText(/^Chưa có giá:/)).not.toHaveTextContent('Chùa');
  });

  it('never writes over an amount the traveller typed', () => {
    const plan = planWith(undefined, 'bao-tang-dak-lak');
    show(plan);
    type('Số tiền: Vé Bảo tàng Đắk Lắk', '50k');
    fireEvent.blur(screen.getByLabelText('Số tiền: Vé Bảo tàng Đắk Lắk'));
    click('Thêm một người');
    act(() => setPlan({ ...addToSlot(plan, 'dray-nur', '1-chieu'), people: 3 }));
    expect(screen.getByLabelText('Số tiền: Vé Bảo tàng Đắk Lắk')).toHaveValue('50.000đ');
    expect(names()).toEqual(['Vé Bảo tàng Đắk Lắk', 'Vé thác Dray Nur']);
    cleanup();
    show(plan);
    expect(screen.getByLabelText('Số tiền: Vé Bảo tàng Đắk Lắk')).toHaveValue('50.000đ');
    expect(names()).toEqual(['Vé Bảo tàng Đắk Lắk']);
  });

  it('does not bring back a row the traveller deleted, unless undone', () => {
    show(planWith(undefined, 'bao-tang-dak-lak'));
    click('Xoá khoản Vé Bảo tàng Đắk Lắk');
    expect(names()).toEqual([]);
    click('Hoàn tác');
    expect(names()).toEqual(['Vé Bảo tàng Đắk Lắk']);
    click('Xoá khoản Vé Bảo tàng Đắk Lắk');
    cleanup();
    show(planWith(undefined, 'bao-tang-dak-lak'));
    expect(names()).toEqual([]);
    click('Thêm Vé Bảo tàng Đắk Lắk');
    expect(names()).toEqual(['Vé Bảo tàng Đắk Lắk']);
  });

  it('asks how you travel and adds the rental for every day of the trip', () => {
    show();
    click('Thuê xe máy');
    expect(button('Thuê xe máy')).toHaveAttribute('aria-pressed', 'true');
    expect(names()).toEqual(['Thuê 1 xe máy']);
    expect(screen.getByLabelText('Số ngày: Thuê 1 xe máy')).toHaveValue('3');
    expect(total()).toHaveTextContent('Khoảng 300.000–540.000đ');
    expect(screen.getByRole('link', { name: 'daklak360.vn' })).toBeInTheDocument();
    click('Thuê ô tô');
    expect(names()).toEqual(['Thuê ô tô tự lái']);
    click('Có xe riêng');
    expect(names()).toEqual([]);
    cleanup();
    show();
    expect(button('Có xe riêng')).toHaveAttribute('aria-pressed', 'true');
  });

  it('keeps a rental the traveller has priced when the answer changes', () => {
    show();
    click('Thuê xe máy');
    fireEvent.focus(screen.getByLabelText('Số tiền: Thuê 1 xe máy'));
    type('Số tiền: Thuê 1 xe máy', '150k');
    click('Thuê ô tô');
    expect(names()).toEqual(['Thuê 1 xe máy', 'Thuê ô tô tự lái']);
  });

  it('keeps the answer and the deleted rows when read back, and drops junk', () => {
    const stored = { v: 1, done: [], items: [], rows: [], xe: 'o-to', bo: ['dray-nur'] };
    expect(readPrep(JSON.stringify(stored))).toEqual({ state: stored, damaged: false });
    const junk = readPrep(JSON.stringify({ ...stored, xe: 'tau', bo: [1, 'a b'] }));
    expect(junk.state).toEqual({ v: 1, done: [], items: [], rows: [] });
    expect(junk.damaged).toBe(true);
    expect(PREP_KEY).toBe('dl-prep-v2');
  });

  it('takes the price a place carries when the guide has none, lodging left out', () => {
    const priced = PLACES.map((p) => (p.id === 'bun-do-thu' ? { ...p, priceFrom: 30_000, priceTo: 40_000 } : p));
    const plan = addCustom(planWith(undefined, 'bun-do-thu', 'lak-tented-camp'), '1-toi', { title: 'Nghỉ', durationMin: 30 });
    const { rows, missing } = planCosts(plan, 2, priced);
    expect(rows.map((r) => [r.name, r.per, r.goiY])).toEqual([['Ăn ở Bún đỏ Thu', 'moi', 'diem:bun-do-thu']]);
    expect(missing).toEqual([]);
  });

  it.each([
    ['name', 'Tên khoản 1', 'Xe của Nam'],
    ['way of counting', 'Cách tính: Thuê 1 xe máy', 'moi'],
    ['amount', 'Số tiền: Thuê 1 xe máy', '150k'],
    ['number of days', 'Số ngày: Thuê 1 xe máy', '2'],
  ])('keeps a rental whose %s the traveller changed', (_what, label, value) => {
    show();
    click('Thuê xe máy');
    type(label, value);
    click('Có xe riêng');
    expect(names()).toHaveLength(1);
  });

  it('shortens a long list of places without a price', () => {
    show(planWith(undefined, 'bun-do-thu', 'bun-do-hong', 'di-oi-2', 'me-garden', 'banh-canh-co-lien', 'ga-nuong-linh', 'lak-leo'));
    expect(screen.getByText(/^Chưa có giá:/)).toHaveTextContent(
      'Chưa có giá: Bún đỏ Thu, Bún đỏ Hồng, Tiệm cà phê Dí Ơi, Mê Garden và 3 nơi nữa',
    );
    // Trong số còn lại có khoản tự thêm thì không gọi là "nơi".
    click('Thêm khoản');
    expect(screen.getByText(/^Chưa có giá:/)).toHaveTextContent('Chưa có giá: khoản 1, Bún đỏ Thu, Bún đỏ Hồng, Tiệm cà phê Dí Ơi và 4 khoản nữa');
  });

  it('warns that the Dray Sáp ticket may be the Dray Nur one, only when both falls are planned', () => {
    const warning = 'Nguồn ghi vé này cho cụm Dray Nur, Dray Sáp. Hỏi tại quầy xem có phải mua hai lần.';
    const both = planWith(undefined, 'dray-nur', 'thac-dray-sap');
    show(both);
    expect(names()).toEqual(['Vé thác Dray Nur', 'Vé thác Dray Sáp']);
    expect(screen.getByText(warning).closest('li')).toContainElement(screen.getByLabelText('Số tiền: Vé thác Dray Sáp'));
    act(() => setPlan(removeFromPlan(both, 'dray-nur')));
    expect(screen.queryByText(warning)).toBeNull();
  });
});

describe('big costs that are left out', () => {
  const left = () => screen.queryByText(/^Chưa gồm/);

  it('are named under the total and next to the closed heading', () => {
    show(planWith(undefined, 'bao-tang-dak-lak'));
    expect(left()).toHaveTextContent('Chưa gồm vé tới Buôn Ma Thuột, phòng ngủ, ăn uống.');
    click('Chi phí');
    expect(button('Chi phí').closest('section')).toHaveTextContent('30.000đ mỗi người. Chưa gồm vé tới Buôn Ma Thuột, phòng ngủ, ăn uống');
  });

  it('leave the sentence once a row covers them, from the offers or typed by hand', () => {
    show(planWith(undefined, 'bao-tang-dak-lak'));
    click('Thêm Xe giường nằm TP.HCM, một chiều');
    expect(left()).toHaveTextContent('Chưa gồm phòng ngủ, ăn uống.');
    click('Thêm Khách sạn tầm trung khá');
    expect(left()).toHaveTextContent('Chưa gồm ăn uống.');
    click('Thêm khoản');
    type('Tên khoản 4', 'Ăn uống 3 ngày');
    // Có tên mà chưa có số thì vẫn chưa nằm trong tổng.
    expect(left()).toHaveTextContent('Chưa gồm ăn uống.');
    type('Số tiền: Ăn uống 3 ngày', '900k');
    expect(left()).toBeNull();
  });

  it('still mention the other meals when only one meal is priced', () => {
    const rows = [{ id: 'r', name: 'Bữa trưa', amount: 100_000, per: 'moi' as const, goiY: 'com-yok-don' }];
    expect(notIncluded(rows, 2, 2, ['Bún đỏ Thu'])).toBe('Chưa gồm vé tới Buôn Ma Thuột, phòng ngủ, các bữa còn lại');
  });

  it.each(['Tiền dự phòng', 'Phòng khi phát sinh', 'Vé xe điện'])('does not take "%s" for the big items', (name) => {
    const rows = [{ id: 'x', name, amount: 500_000, per: 'chia' as const }];
    expect(notIncluded(rows, 2, 2)).toBe('Chưa gồm vé tới Buôn Ma Thuột, phòng ngủ, ăn uống');
  });

  it.each(['Đặt phòng', 'Phòng đôi 2 đêm', 'Tiền phòng'])('takes "%s" for the room', (name) => {
    expect(notIncluded([{ id: 'x', name, amount: 500_000, per: 'chia' as const }], 2, 2)).toBe('Chưa gồm vé tới Buôn Ma Thuột, ăn uống');
  });
});

describe('fuel', () => {
  it('is said to be left out next to the total when something is rented', () => {
    show();
    expect(screen.queryByText('Chưa tính xăng.')).toBeNull();
    click('Thuê ô tô');
    expect(screen.getByText('Chưa tính xăng.')).toBeInTheDocument();
    click('Có xe riêng');
    expect(screen.queryByText('Chưa tính xăng.')).toBeNull();
  });
});
