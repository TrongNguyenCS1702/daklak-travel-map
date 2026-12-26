// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Place } from '../../data/types';
import { addToSlot, emptyPlan, type Plan } from '../../lib/itinerary';
import ExploreArea, { type ExploreAreaProps } from '../areas/ExploreArea';
import { filterBy, NO_FILTERS, type Filters, type SortKey } from '../../lib/filters';
import SlotPicker from './SlotPicker';
import { useStaleLayerGuard } from './useBackLayer';

const lake: Place = {
  id: 'ho', name: 'Hồ Mẫu', category: 'thien-nhien', tier: 'goi-y', cluster: 'ho-lak', lngLat: [108.17, 12.41],
  durationMin: 90, bestSlot: 'sang', why: 'Mặt hồ phẳng.', tips: ['Mang áo'], sources: ['https://www.example.org/a'],
  verifiedAt: '2026-12-24', address: 'Bến hồ', cultureSection: 'voi',
  photos: [{ src: 'photos/x.webp', credit: 'Người Chụp', license: 'CC BY-SA 4.0', sourceUrl: 'https://commons.wikimedia.org/x', alt: 'Thuyền trên hồ' }],
};
const camp: Place = {
  ...lake, id: 'leu', name: 'Lều Mẫu', category: 'luu-tru', tier: 'them', bestSlot: 'toi', photos: [], unverified: true,
  coordPrecision: 'xa', phone: '0900 000 000', address: 'Xã Mẫu', cultureSection: undefined, ticket: 'Khoảng 40.000đ',
};
const all = [lake, camp];
const drive = () => 30;

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

interface HarnessProps extends Partial<ExploreAreaProps> {
  initial?: Plan;
  open?: string;
  onPlan?: (plan: Plan, message: string) => void;
}
function Harness({ initial = emptyPlan(3), open, onPlan, ...over }: HarnessProps) {
  const [plan, setPlan] = useState(initial);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sort, setSort] = useState<SortKey>('nen');
  const [id, setId] = useState(open ?? '');
  useStaleLayerGuard(); // ở trang thật do App gắn
  return (
    <ExploreArea
      places={filterBy(all, query, filters, { liked: new Set(), planned: new Set(), drive })}
      allPlaces={all}
      plan={plan}
      query={query}
      onQuery={setQuery}
      filters={filters}
      onFilters={setFilters}
      sort={sort}
      onSort={setSort}
      selected={all.find((p) => p.id === id) ?? null}
      level="cao"
      floating={false}
      hoveredId={null}
      onHoverPlace={() => {}}
      onFocusPlace={() => {}}
      onOpenPlace={setId}
      onClosePlace={() => setId('')}
      onChangePlan={(next, message) => {
        setPlan(next);
        onPlan?.(next, message);
      }}
      onOpenCulture={() => {}}
      onShowOnMap={() => {}}
      drive={drive}
      {...over}
    />
  );
}
const card = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });
const chip = (name: string) => screen.getByRole('button', { name });
const search = () => screen.getByRole('searchbox', { name: 'Tìm điểm' });

describe('list', () => {
  it('shows a card with category, drive time, play time and the unverified mark', () => {
    render(<Harness />);
    expect(screen.getByText('2 điểm')).toBeInTheDocument();
    expect(card('Hồ Mẫu')).toHaveTextContent(/Thiên nhiên.*30 phút.*chơi 1 giờ 30/);
    expect(card('Lều Mẫu')).toHaveTextContent('Chưa xác minh');
    expect(card('Hồ Mẫu')).not.toHaveTextContent('Chưa xác minh');
    const img = card('Hồ Mẫu').querySelector('img')!;
    // Thẻ đầu nằm ngay trên màn nên tải luôn; thẻ sau vẫn tải lười (PlacePhoto.test).
    expect(img).toHaveAttribute('loading', 'eager');
    expect(img).toHaveAttribute('width');
    expect(img).toHaveAttribute('height');
  });

  it('falls back to a drawing when the photo fails to load', () => {
    render(<Harness />);
    fireEvent.error(card('Hồ Mẫu').querySelector('img')!);
    expect(card('Hồ Mẫu').querySelector('img')).toBeNull();
    expect(card('Hồ Mẫu').querySelector('.anh--thay')).not.toBeNull();
  });

  it('filters by several categories and by search at once, with no "Tất cả" chip', async () => {
    render(<Harness />);
    expect(screen.queryByRole('button', { name: 'Tất cả' })).toBeNull();
    // Loại ít dùng nằm trong bảng "Lọc", đang bật thì mới có chip trên hàng.
    expect(screen.queryByRole('button', { name: 'Chỗ ngủ' })).toBeNull();
    fireEvent.click(chip('Lọc'));
    fireEvent.click(chip('Chỗ ngủ'));
    fireEvent.click(chip('Đóng'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(chip('Chỗ ngủ')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('1 điểm')).toBeInTheDocument();
    fireEvent.click(chip('Thiên nhiên'));
    expect(screen.getByText('2 điểm')).toBeInTheDocument();
    fireEvent.change(search(), { target: { value: 'ho mau' } });
    expect(screen.getByText('1 điểm')).toBeInTheDocument();
    fireEvent.click(chip('Thiên nhiên'));
    expect(screen.getByText('Không có điểm nào tên "ho mau". Thử tên ngắn hơn hoặc bỏ bộ lọc.')).toBeInTheDocument();
    fireEvent.click(chip('Xoá tìm kiếm'));
    expect(screen.getByText('2 điểm')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chỗ ngủ' })).toBeNull();
    expect(search()).toHaveValue('');
  });

  it('says where a planned place is, instead of the add button', () => {
    render(<Harness initial={addToSlot(emptyPlan(3), 'ho', '2-sang')} />);
    expect(card('Hồ Mẫu')).toHaveTextContent('Đã có trong lịch: Ngày 2, sáng');
    expect(screen.queryByRole('button', { name: 'Thêm Hồ Mẫu vào lịch' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Thêm Lều Mẫu vào lịch' })).toBeInTheDocument();
  });

  it('reports hover and keyboard focus for the matching pin, and marks the hovered card', () => {
    const onHover = vi.fn();
    render(<Harness onHoverPlace={onHover} hoveredId="leu" />);
    fireEvent.mouseEnter(card('Hồ Mẫu').closest('li')!);
    expect(onHover).toHaveBeenLastCalledWith('ho');
    fireEvent.mouseLeave(card('Hồ Mẫu').closest('li')!);
    expect(onHover).toHaveBeenLastCalledWith(null);
    fireEvent.focus(card('Hồ Mẫu'));
    expect(onHover).toHaveBeenLastCalledWith('ho');
    expect(card('Lều Mẫu').closest('li')).toHaveClass('the--chon');
  });

  it('tells the map which card the swipe rested on', () => {
    vi.useFakeTimers();
    const onFocus = vi.fn();
    render(<Harness level="vua" floating onFocusPlace={onFocus} />);
    const strip = screen.getByRole('list');
    // Cuộn do chương trình (đổi bộ lọc, đưa focus) không tính là vuốt.
    fireEvent.scroll(strip);
    act(() => void vi.advanceTimersByTime(200));
    expect(onFocus).not.toHaveBeenCalled();
    fireEvent.touchMove(strip);
    fireEvent.scroll(strip);
    act(() => void vi.advanceTimersByTime(100));
    expect(onFocus).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(60));
    expect(onFocus).toHaveBeenCalledWith('ho');
    vi.useRealTimers();
  });
});

describe('detail', () => {
  it('has the content, the sources and the date it was checked', () => {
    render(<Harness open="ho" />);
    expect(screen.getByRole('heading', { name: 'Hồ Mẫu' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Thuyền trên hồ' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'CC BY-SA 4.0' })).toHaveAttribute('href', 'https://commons.wikimedia.org/x');
    expect(screen.getByText('30 phút từ Buôn Ma Thuột')).toBeInTheDocument();
    expect(screen.getByText('Chơi 1 giờ 30')).toBeInTheDocument();
    expect(screen.getByText('Hỏi lại trước khi đi.')).toBeInTheDocument();
    expect(screen.getByText('Mang áo')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Nguồn (1)' }));
    expect(screen.getByRole('link', { name: 'example.org' })).toHaveAttribute('href', 'https://www.example.org/a');
    expect(screen.getByText('Kiểm tra ngày 24/12/2026')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Voi ở Đắk Lắk/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chỉ đường' })).toHaveAttribute('href', expect.stringContaining('12.41,108.17'));
    expect(screen.queryByText('Vị trí gần đúng')).toBeNull();
  });

  it('flags an unverified place, an approximate position and missing photo, price or hours', () => {
    render(<Harness open="leu" />);
    expect(screen.getByText('Chưa xác minh còn mở')).toBeInTheDocument();
    expect(screen.getByText('Vị trí gần đúng')).toBeInTheDocument();
    expect(screen.getByText('Chưa có ảnh')).toBeInTheDocument();
    expect(screen.getByText('Vé: Khoảng 40.000đ')).toBeInTheDocument();
    expect(screen.getByText('Giờ mở cửa: Hỏi lại trước khi đi.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Gọi 0900 000 000' })).toHaveAttribute('href', 'tel:0900000000');
  });

  it('adds through the slot picker, preselecting the best slot', async () => {
    const onPlan = vi.fn();
    render(<Harness open="ho" onPlan={onPlan} />);
    fireEvent.click(chip('Thêm vào lịch'));
    const dialog = screen.getByRole('dialog', { name: 'Xếp vào buổi nào?' });
    expect(within(dialog).getByRole('button', { name: /^Ngày 1, buổi sáng: 4 giờ trống, 0 điểm/ })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(dialog).getByRole('button', { name: /^Ngày 2, buổi tối/ }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Thêm vào Ngày 2, buổi tối' }));
    expect(onPlan.mock.calls[0][0].slots['2-toi']).toEqual(['ho']);
    expect(onPlan.mock.calls[0][1]).toBe('Đã thêm vào Ngày 2, buổi tối.');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('keeps a full slot selectable and says it does not fit', () => {
    const busy = addToSlot(addToSlot(emptyPlan(2), 'leu', '1-sang'), 'x', '1-chieu');
    render(<Harness open="ho" initial={{ ...busy, custom: { c_1: { title: 'Bận', durationMin: 330 } }, slots: { ...busy.slots, '1-chieu': ['c_1'] } }} />);
    fireEvent.click(chip('Thêm vào lịch'));
    const full = screen.getByRole('button', { name: /^Ngày 1, buổi chiều: quá 1 giờ, 1 điểm, không đủ giờ/ });
    expect(full).toBeEnabled();
    fireEvent.click(full);
    expect(chip('Thêm vào Ngày 1, buổi chiều')).toBeInTheDocument();
  });

  it('the back button closes the picker before anything else', async () => {
    const onClose = vi.fn();
    render(<Harness open="ho" onClosePlace={onClose} />);
    fireEvent.click(chip('Thêm vào lịch'));
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onClose).not.toHaveBeenCalled();
  });

  it('Escape closes only the picker', async () => {
    const onClose = vi.fn();
    render(<Harness open="ho" onClosePlace={onClose} />);
    fireEvent.click(chip('Thêm vào lịch'));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('article'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('moves or removes a planned place in place', async () => {
    const onPlan = vi.fn();
    render(<Harness open="ho" initial={addToSlot(emptyPlan(3), 'ho', '2-sang')} onPlan={onPlan} />);
    expect(screen.getByText('Ngày 2, buổi sáng')).toBeInTheDocument();
    expect(screen.getByText('8:00–9:30')).toBeInTheDocument();
    fireEvent.click(chip('Đổi buổi'));
    fireEvent.click(screen.getByRole('button', { name: /^Chuyển sang Ngày/ }));
    expect(onPlan.mock.calls[0][1]).toBe('Đã chuyển sang Ngày 1, buổi sáng.');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(chip('Bỏ khỏi lịch'));
    expect(onPlan.mock.calls[1][1]).toBe('Đã bỏ Hồ Mẫu khỏi Ngày 1.');
    expect(chip('Thêm vào lịch')).toBeInTheDocument();
  });

  it('the + on a card opens the same picker', () => {
    render(<Harness />);
    fireEvent.click(chip('Thêm Lều Mẫu vào lịch'));
    expect(screen.getByRole('dialog', { name: 'Xếp vào buổi nào?' })).toHaveTextContent('Lều Mẫu');
  });
});

describe('keyboard focus', () => {
  const back = () => screen.getByRole('button', { name: 'Quay lại danh sách' });
  const heading = () => screen.getByRole('heading', { name: 'Danh sách điểm' });
  const open = (name: string) => {
    card(name).focus();
    fireEvent.click(card(name));
  };

  it('moves into the detail on open, and back to the card on close without scrolling', () => {
    render(<Harness />);
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    open('Hồ Mẫu');
    expect(back()).toHaveFocus();
    focus.mockClear();
    fireEvent.click(back());
    expect(card('Hồ Mẫu')).toHaveFocus();
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
    focus.mockRestore();
  });

  it('Escape inside the detail closes it and returns to the card', () => {
    render(<Harness />);
    open('Lều Mẫu');
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('article')).toBeNull();
    expect(card('Lều Mẫu')).toHaveFocus();
  });

  it('returns to whatever opened the detail, such as a map pin', () => {
    const pin = document.createElement('button');
    document.body.append(pin);
    const props: HarnessProps = {};
    const { rerender } = render(<Harness {...props} />);
    pin.focus();
    rerender(<Harness selected={lake} />);
    rerender(<Harness selected={null} />);
    expect(pin).toHaveFocus();
    pin.remove();
  });

  it('tries the card first when the area was mounted with the detail already open', () => {
    render(<Harness open="ho" />);
    expect(back()).toHaveFocus();
    fireEvent.click(back());
    expect(card('Hồ Mẫu')).toHaveFocus();
  });

  it('keeps focus inside after "Bỏ khỏi lịch", so Escape still closes', () => {
    render(<Harness open="ho" initial={addToSlot(emptyPlan(3), 'ho', '2-sang')} />);
    chip('Bỏ khỏi lịch').focus();
    fireEvent.click(chip('Bỏ khỏi lịch'));
    expect(back()).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('article')).toBeNull();
  });

  it.each([
    ['the "Xem trên bản đồ" button', () => chip('Xem trên bản đồ')],
    ['a gallery link', () => screen.getByRole('link', { name: 'CC BY-SA 4.0' })],
    ['the primary button', () => chip('Thêm vào lịch')],
  ])('keeps focus inside when the sheet goes compact and drops %s', (_, control) => {
    const { rerender } = render(<Harness open="ho" floating level="vua" />);
    control().focus();
    rerender(<Harness open="ho" floating level="thap" />);
    expect(back()).toHaveFocus();
  });

  it('goes to the list heading when the card is gone', () => {
    const { rerender } = render(<Harness />);
    open('Hồ Mẫu');
    rerender(<Harness places={[camp]} />);
    fireEvent.click(back());
    expect(heading()).toHaveFocus();
  });

  it('after adding with the + on a card, focus stays on that card', async () => {
    render(<Harness />);
    const plus = chip('Thêm Hồ Mẫu vào lịch');
    plus.focus();
    fireEvent.click(plus);
    fireEvent.click(chip('Thêm vào Ngày 1, buổi sáng'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(card('Hồ Mẫu')).toHaveFocus();
  });
});

describe('slot picker layer', () => {
  const layer = () => !!(window.history.state as { lop?: boolean } | null)?.lop;

  it('keeps focus in the dialog after a click on its text', () => {
    render(<Harness open="ho" />);
    fireEvent.click(chip('Thêm vào lịch'));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('tabindex', '-1');
    dialog.focus();
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(chip('Thêm vào Ngày 1, buổi sáng')).toHaveFocus();
    // Tab xuôi từ hộp thì trình duyệt tự vào nút đầu tiên bên trong: không chặn.
    dialog.focus();
    expect(fireEvent.keyDown(dialog, { key: 'Tab' })).toBe(true);
  });

  it('drops a history entry left over from a reload', async () => {
    window.history.pushState({ lop: true }, '');
    render(<Harness />);
    await waitFor(() => expect(layer()).toBe(false));
  });

  it('does not stop on the old entry when going Forward after closing', async () => {
    render(<Harness open="ho" />);
    fireEvent.click(chip('Thêm vào lịch'));
    fireEvent.click(chip('Đóng'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const popped = () => new Promise((done) => window.addEventListener('popstate', done, { once: true }));
    const forward = popped();
    act(() => window.history.forward());
    await act(async () => void (await forward));
    await waitFor(() => expect(layer()).toBe(false));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('detail content', () => {
  it('shows the January note', () => {
    const noted = { ...lake, januaryNote: 'Ít nước' };
    render(<Harness selected={noted} />);
    expect(screen.getByRole('heading', { name: 'Tháng 1' })).toBeInTheDocument();
    expect(screen.getByText('Ít nước')).toBeInTheDocument();
  });

  it('opens the culture section from its link', () => {
    const open = vi.fn();
    render(<Harness open="ho" onOpenCulture={open} />);
    fireEvent.click(screen.getByRole('button', { name: /Đọc về/ }));
    expect(open).toHaveBeenCalledWith('voi');
  });
});

describe('card credit', () => {
  const item = (name: string) => card(name).closest('li')!;

  it('credits every card photo, outside the button', () => {
    render(<Harness />);
    const credit = within(item('Hồ Mẫu')).getByText('CC BY-SA 4.0').parentElement!;
    expect(credit).toHaveTextContent('Ảnh: Người Chụp, CC BY-SA 4.0');
    expect(card('Hồ Mẫu')).not.toContainElement(credit);
    expect(within(item('Lều Mẫu')).queryByText(/^Ảnh:/)).toBeNull();
  });

  it('drops the credit when the photo fails to load', () => {
    render(<Harness />);
    fireEvent.error(card('Hồ Mẫu').querySelector('img')!);
    expect(within(item('Hồ Mẫu')).queryByText(/^Ảnh:/)).toBeNull();
  });
});

describe('swipe flag', () => {
  it('forgets a swipe once the strip has rested', () => {
    vi.useFakeTimers();
    const onFocus = vi.fn();
    render(<Harness level="vua" floating onFocusPlace={onFocus} />);
    const strip = screen.getByRole('list');
    fireEvent.touchMove(strip);
    fireEvent.scroll(strip);
    act(() => void vi.advanceTimersByTime(200));
    fireEvent.scroll(strip);
    act(() => void vi.advanceTimersByTime(200));
    expect(onFocus).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});

describe('price and hours', () => {
  it('does not ask again when a tip already says to ask on the spot', () => {
    render(<Harness selected={{ ...lake, tips: ['Giá khoảng 150.000đ. Giờ chạy chưa xác minh, hỏi tại chỗ.'] }} />);
    expect(screen.queryByRole('heading', { name: 'Vé và giờ mở cửa' })).toBeNull();
    expect(screen.queryByText('Hỏi lại trước khi đi.')).toBeNull();
  });
});

describe('tour with a fixed start, in the slot picker', () => {
  it('says the time is only worked out for the morning tour', () => {
    render(<SlotPicker place={{ ...lake, startsAt: '08:00' }} plan={emptyPlan(2)} known={all} drive={drive} onPick={() => {}} onClose={() => {}} />);
    expect(screen.getByText('Giờ ở đây chỉ tính cho tour sáng 8:00; muốn đi tour chiều thì hỏi khi đặt.')).toBeInTheDocument();
    cleanup();
    render(<SlotPicker place={lake} plan={emptyPlan(2)} known={all} drive={drive} onPick={() => {}} onClose={() => {}} />);
    expect(screen.queryByText('Giờ ở đây chỉ tính cho tour sáng 8:00; muốn đi tour chiều thì hỏi khi đặt.')).toBeNull();
  });
});

describe('trial plan, place already in the suggestion', () => {
  it('says so on the card button and in the picker, with no day badge', () => {
    render(<Harness initial={addToSlot(emptyPlan(3), 'ho', '2-sang')} trial />);
    expect(card('Hồ Mẫu')).not.toHaveTextContent('Ngày 2');
    expect(screen.queryByRole('button', { name: 'Thêm Hồ Mẫu vào lịch' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Đổi buổi cho Hồ Mẫu, đã có trong lịch gợi ý' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Đã có trong lịch gợi ý, chọn buổi để chuyển.');
    expect(within(dialog).getByRole('button', { name: /^Chuyển sang Ngày/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thêm Lều Mẫu vào lịch' })).toBeInTheDocument();
  });
});
