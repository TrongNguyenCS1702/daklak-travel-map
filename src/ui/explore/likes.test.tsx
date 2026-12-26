// @vitest-environment jsdom
/** Thả tim, lọc nhanh, sắp xếp, danh sách dài, Hợp ý: chạy qua cả App. */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Place } from '../../data/types';
import { FRIEND_KEY } from '../../lib/friendLikes';
import { LIKES_KEY } from '../../lib/likes';
import { decodeLikes, encodeLikes } from '../../lib/likesLink';
import { NO_FILTERS, type Filters, type SortKey } from '../../lib/filters';
import { addToSlot, emptyPlan } from '../../lib/itinerary';
import ExploreArea, { type ExploreAreaProps } from '../areas/ExploreArea';
import { preloadAreas } from '../areas/lazyAreas';

const map = vi.hoisted(() => ({ props: null as any }));
vi.mock('../../map/MapView', () => ({
  default: (props: any) => {
    map.props = props;
    return null;
  },
}));

import App from '../../App';
import { VISIBLE_PLACES } from '../../data/places';

const KNOWN = new Set(VISIBLE_PLACES.map((p) => p.id));
const [one, two, three] = VISIBLE_PLACES;
const save = (ids: string[], name?: string) => localStorage.setItem(LIKES_KEY, JSON.stringify({ v: 1, name, ids }));
const saved = () => JSON.parse(localStorage.getItem(LIKES_KEY) ?? '{"ids":[]}').ids as string[];
const open = (hash: string) => window.history.replaceState(null, '', `/${hash}`);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
/** Trên điện thoại các nhu cầu nằm trong bảng "Lọc". */
const pick = async (need: string) => {
  fireEvent.click(button(/^Lọc/));
  const sheet = within(screen.getByRole('dialog', { name: 'Lọc điểm' }));
  fireEvent.click(sheet.getByRole('button', { name: need }));
  fireEvent.click(sheet.getByRole('button', { name: 'Đóng' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
};
const dialog = () => screen.getByRole('dialog', { name: 'Lọc điểm' });

beforeAll(() => preloadAreas());
afterEach(async () => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  open('');
  // Bỏ bản chưa lưu được còn nằm trong bộ nhớ của useLikes.
  window.dispatchEvent(new StorageEvent('storage', { key: LIKES_KEY }));
  vi.unstubAllGlobals();
});

describe('heart', () => {
  it('toggles with a name that says which way, and tells once where to find them', () => {
    render(<App />);
    const heart = button(`Thả tim ${one.name}`);
    expect(heart).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(heart);
    expect(heart).toHaveAttribute('aria-pressed', 'true');
    expect(heart).toHaveAccessibleName(`Bỏ tim ${one.name}`);
    expect(screen.getByTestId('toast')).toHaveTextContent('Đã thả tim. Xem lại ở bộ lọc Đã thả tim.');
    expect(saved()).toEqual([one.id]);
    expect(map.props.liked).toEqual([one.id]);
  });

  it('keeps the cards in place when hearted', () => {
    render(<App />);
    const names = () => [...document.querySelectorAll('.the__ten')].map((n) => n.textContent);
    const before = names();
    const last = VISIBLE_PLACES.find((p) => p.name === before.at(-1))!;
    fireEvent.click(button(`Thả tim ${last.name}`));
    expect(names()).toEqual(before);
  });

  it('is on the place page too', () => {
    open(`#/kham-pha/${one.id}`);
    render(<App />);
    const page = within(screen.getByRole('article'));
    fireEvent.click(page.getByRole('button', { name: `Thả tim ${one.name}` }));
    expect(saved()).toEqual([one.id]);
  });

  it('moves focus to a neighbour when unhearting removes the card', async () => {
    save([one.id, two.id]);
    render(<App />);
    await pick('Đã thả tim');
    const hearts = () => screen.getAllByRole('button', { name: /^Bỏ tim/ });
    const first = hearts()[0];
    first.focus();
    fireEvent.click(first);
    expect(hearts()).toHaveLength(1);
    expect(hearts()[0]).toHaveFocus();
  });
});

describe('filters on the phone', () => {
  it('opens a dialog that applies at once, counts, closes on Escape and gives focus back', async () => {
    render(<App />);
    const trigger = button('Lọc');
    trigger.focus();
    fireEvent.click(trigger);
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cà phê' }));
    const n = VISIBLE_PLACES.filter((p) => p.category === 'ca-phe').length;
    expect(within(dialog()).getByRole('button', { name: `Xem ${n} điểm` })).toBeInTheDocument();
    expect(map.props.places.map((p: Place) => p.category)).toEqual(Array(n).fill('ca-phe'));
    fireEvent.keyDown(dialog(), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(button('Lọc (1)')).toHaveFocus();
  });

  it('disables a chip that would leave nothing, and hides it from the row', () => {
    render(<App />);
    const empty = !VISIBLE_PLACES.some((p) => p.meals?.includes('trua'));
    if (!empty) return;
    expect(screen.queryByRole('button', { name: 'Ăn trưa' })).toBeNull();
    fireEvent.click(button('Lọc'));
    expect(within(dialog()).getByRole('button', { name: /^Ăn trưa/ })).toBeDisabled();
  });

  it('keeps filter and sort through opening a place and switching areas', async () => {
    render(<App />);
    fireEvent.click(button('Cà phê'));
    fireEvent.click(button('Lọc (1)'));
    fireEvent.click(within(dialog()).getByRole('radio', { name: 'Gần Buôn Ma Thuột' }));
    fireEvent.keyDown(dialog(), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('link', { name: 'Chuẩn bị' }));
    fireEvent.click(screen.getByRole('link', { name: 'Khám phá' }));
    expect(button('Cà phê')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(button('Lọc (1)'));
    expect(within(dialog()).getByRole('radio', { name: 'Gần Buôn Ma Thuột' })).toBeChecked();
  });

  it('does not count the suggested plan nobody accepted as "in the plan"', async () => {
    render(<App />);
    await pick('Chưa có trong lịch');
    expect(screen.getByText(`${VISIBLE_PLACES.length} điểm`)).toBeInTheDocument();
  });

  it('points at the suggestion instead of saying nothing has that name', () => {
    render(<App />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'mien phi gan' } });
    expect(screen.getByText('Bấm gợi ý ở trên để lọc.')).toBeInTheDocument();
    expect(screen.queryByText(/^Không có điểm nào tên/)).toBeNull();
  });

  it('offers the matching filter for the words typed', () => {
    render(<App />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'gan' } });
    fireEvent.click(button(/^Lọc: Trong 15 phút \(\d+\)$/));
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(button('Trong 15 phút')).toHaveAttribute('aria-pressed', 'true');
  });

  it('explains an empty hearted list', () => {
    render(<App />);
    fireEvent.click(button('Lọc'));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Đã thả tim' }));
    expect(screen.getByText('Chưa thả tim điểm nào. Bấm hình tim trên ảnh để giữ lại điểm muốn đi.')).toBeInTheDocument();
    expect(within(dialog()).getByRole('button', { name: 'Không có điểm nào' })).toBeDisabled();
  });

  it('switches to the short list, grouped by area with counts', () => {
    render(<App />);
    fireEvent.click(button('Mở rộng danh sách'));
    fireEvent.click(button('Xem gọn'));
    const heads = screen.getAllByRole('heading', { level: 3 });
    const total = heads.reduce((sum, h) => sum + Number(/(\d+) điểm/.exec(h.textContent!)![1]), 0);
    expect(total).toBe(VISIBLE_PLACES.length);
    fireEvent.click(button(new RegExp(`^${one.name}`)));
    expect(screen.getByRole('article', { name: one.name })).toBeInTheDocument();
  });
});

describe('sending', () => {
  it('asks the name once, never requires it, and shares a link that reads back', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { share }));
    save([one.id, two.id]);
    render(<App />);
    await pick('Đã thả tim');
    fireEvent.click(button('Mở rộng danh sách'));
    expect(button('Xếp lịch từ 2 điểm')).toBeInTheDocument();
    expect(screen.getByText('Link chỉ chứa danh sách điểm và tên bạn gõ.')).toBeInTheDocument();
    fireEvent.click(button('Gửi cho bạn'));
    expect(share).not.toHaveBeenCalled();
    await act(async () => void fireEvent.click(button('Gửi link')));
    const url = share.mock.calls[0][0].url as string;
    expect(decodeLikes(url.split('#t=')[1], KNOWN)).toEqual({ v: 1, ids: [one.id, two.id] });
    await act(async () => void fireEvent.click(button('Gửi cho bạn')));
    expect(share).toHaveBeenCalledTimes(2);
  });

  it('says what the link holds while asking the name, and after copying, in the card strip too', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('no'));
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { share: undefined, clipboard: { writeText } }));
    save([one.id]);
    render(<App />);
    await pick('Đã thả tim');
    const box = () => button(/^(Gửi cho bạn|Gửi link)$/).closest('.gui')!;
    expect(box()).not.toHaveClass('gui--noi');
    fireEvent.click(button('Gửi cho bạn'));
    expect(box()).toHaveClass('gui--noi');
    await act(async () => void fireEvent.click(button('Gửi link')));
    expect(box()).toHaveClass('gui--noi');
    expect(screen.getByRole('textbox', { name: /^Chép không được/ })).toHaveValue(`${window.location.origin}/#t=${encodeLikes({ v: 1, ids: [one.id] })}`);
  });

  it('copies the link and says so without a share sheet', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { share: undefined, clipboard: { writeText } }));
    save([one.id], 'Lan');
    render(<App />);
    await pick('Đã thả tim');
    await act(async () => void fireEvent.click(button('Gửi cho bạn')));
    expect(writeText.mock.calls[0][0]).toContain('#t=');
    expect(screen.getByTestId('toast')).toHaveTextContent('Đã chép link');
  });
});

describe('Hợp ý', () => {
  const link = (ids: string[], name?: string) => `#t=${encodeLikes({ v: 1, name, ids })}`;
  const hy = () => within(document.querySelector<HTMLElement>('.hy')!);
  const group = (name: RegExp) => screen.getByRole('heading', { name }).parentElement!;

  it('shows both, only them, only me, without touching my hearts, and lets me heart there', () => {
    save([one.id, three.id]);
    open(link([one.id, two.id], 'Lan'));
    render(<App />);
    expect(window.location.hash).toBe('#/hop-y');
    expect(screen.getByText(/^Lan đã thả tim 2 điểm/)).toBeInTheDocument();
    expect(group(/^Cả hai cùng thích/)).toHaveTextContent(one.name);
    expect(group(/^Chỉ Lan thích/)).toHaveTextContent(two.name);
    expect(group(/^Chỉ mình thích/)).toHaveTextContent(three.name);
    expect(saved()).toEqual([one.id, three.id]);
    expect(map.props.places.map((p: Place) => p.id).sort()).toEqual([one.id, two.id, three.id].sort());
    expect(map.props.liked).toEqual([one.id]);

    const heart = hy().getByRole('button', { name: `Thả tim ${two.name}` });
    heart.focus();
    fireEvent.click(heart);
    expect(group(/^Cả hai cùng thích/)).toHaveTextContent(two.name);
    expect(hy().getByRole('button', { name: `Bỏ tim ${two.name}` })).toHaveFocus();
    expect(screen.getByText('Cả hai cùng thích 2 điểm')).toBeInTheDocument();
  });

  it('keeps the list for the session so it can be reopened', async () => {
    open(link([two.id]));
    render(<App />);
    expect(sessionStorage.getItem(FRIEND_KEY)).toContain(two.id);
    expect(screen.getByText('Chưa có điểm chung. Thả tim vài điểm bên dưới.')).toBeInTheDocument();
    fireEvent.click(button('Đóng Hợp ý'));
    expect(window.location.hash).toBe('#/kham-pha');
    fireEvent.click(button('Hợp ý'));
    expect(screen.getByRole('heading', { name: 'Hợp ý' })).toBeInTheDocument();
  });

  it('opens a place and comes back to the same row', async () => {
    open(link([two.id]));
    render(<App />);
    fireEvent.click(hy().getByRole('button', { name: new RegExp(`^${two.name}`) }));
    fireEvent.click(button('Quay lại Hợp ý'));
    await waitFor(() => expect(screen.queryByRole('article')).toBeNull());
    expect(hy().getByRole('button', { name: new RegExp(`^${two.name}`) })).toHaveFocus();
  });

  it('reads an own link as all shared', () => {
    save([one.id]);
    open(link([one.id]));
    render(<App />);
    expect(screen.getByText('Hai danh sách trùng hết: 1 điểm cả hai cùng thích.')).toBeInTheDocument();
  });

  it('opens a link pasted into a tab that is already on Khám phá', async () => {
    render(<App />);
    act(() => {
      window.location.hash = link([two.id], 'Lan');
    });
    await waitFor(() => expect(window.location.hash).toBe('#/hop-y'));
    expect(screen.getByText(/^Lan đã thả tim 1 điểm/)).toBeInTheDocument();
  });

  it('is one history step: Back returns to the list, closing leaves no extra entry', async () => {
    sessionStorage.setItem(FRIEND_KEY, JSON.stringify({ v: 1, ids: [two.id] }));
    open('#/kham-pha');
    render(<App />);
    const openIt = () => {
      button('Hợp ý').focus();
      fireEvent.click(button('Hợp ý'));
    };
    const start = window.history.length;
    openIt();
    expect(window.history.length).toBe(start + 1);
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Hợp ý' })).toBeNull());
    expect(window.location.hash).toBe('#/kham-pha');

    openIt();
    const go = vi.spyOn(window.history, 'go');
    fireEvent.click(button('Đóng Hợp ý'));
    expect(go).toHaveBeenCalledWith(-1);
    await waitFor(() => expect(window.location.hash).toBe('#/kham-pha'));
    await waitFor(() => expect(button('Hợp ý')).toHaveFocus());
    go.mockRestore();
  });

  it('closes to the list, without leaving the page, when the link opened the site', () => {
    open(link([two.id]));
    render(<App />);
    const go = vi.spyOn(window.history, 'go');
    fireEvent.click(button('Đóng Hợp ý'));
    expect(go).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('#/kham-pha');
    go.mockRestore();
  });

  it('says a broken link is broken and leads to Khám phá', () => {
    open('#t=khong-phai-ma');
    render(<App />);
    expect(screen.getByText('Link này thiếu một phần. Nhờ bạn gửi lại, hoặc xem mọi điểm.')).toBeInTheDocument();
    fireEvent.click(button('Xem mọi điểm'));
    expect(window.location.hash).toBe('#/kham-pha');
    expect(screen.queryByRole('heading', { name: 'Hợp ý' })).toBeNull();
  });

  it('adds no second list to history when a link is pasted into an open tab and then closed', async () => {
    open('#/kham-pha');
    render(<App />);
    const go = vi.spyOn(window.history, 'go');
    act(() => {
      window.location.hash = link([two.id], 'Lan');
    });
    await screen.findByText(/^Lan đã thả tim 1 điểm/, undefined, { timeout: 5000 });
    fireEvent.click(button('Đóng Hợp ý'));
    expect(go).toHaveBeenLastCalledWith(-1);
    await waitFor(() => expect(window.location.hash).toBe('#/kham-pha'));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Hợp ý' })).toBeNull());
    go.mockRestore();
  });

  it('closes past the older match screen when a second link is pasted onto it', async () => {
    open('#/kham-pha');
    render(<App />);
    const paste = async (ids: string[], name: string) => {
      act(() => {
        window.location.hash = link(ids, name);
      });
      await screen.findByText(new RegExp(`^${name} đã thả tim`));
    };
    await paste([two.id], 'Lan');
    await paste([one.id], 'Hoa');
    fireEvent.click(button('Đóng Hợp ý'));
    await waitFor(() => expect(window.location.hash).toBe('#/kham-pha'));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Hợp ý' })).toBeNull());
  });
});

describe('build from hearts, and long lists', () => {
  const drive = () => 30;
  const many: Place[] = Array.from({ length: 80 }, (_, i) => ({
    ...one, id: `p${i}`, name: `Điểm ${i}`, hidden: undefined, meals: i % 2 ? ['trua'] : undefined,
  }));
  function Harness(over: Partial<ExploreAreaProps>) {
    const [filters, setFilters] = useState<Filters>(NO_FILTERS);
    const [sort, setSort] = useState<SortKey>('nen');
    return (
      <ExploreArea
        places={many} allPlaces={many} plan={addToSlot(emptyPlan(3), 'p1', '1-sang')} query="" onQuery={() => {}}
        filters={filters} onFilters={setFilters} sort={sort} onSort={setSort} selected={null} level="cao" floating={false}
        hoveredId={null} onHoverPlace={() => {}} onFocusPlace={() => {}} onOpenPlace={() => {}} onClosePlace={() => {}}
        onChangePlan={() => {}} onOpenCulture={() => {}} onShowOnMap={() => {}} drive={drive} {...over}
      />
    );
  }

  it('renders 80 places, lazy beyond the first ones', () => {
    render(<Harness compact />);
    expect(document.querySelectorAll('.dd')).toHaveLength(80);
    expect(document.querySelectorAll('.dd img[loading="lazy"]')).toHaveLength(80);
    cleanup();
    render(<Harness />);
    expect(document.querySelectorAll('.the')).toHaveLength(80);
    expect(document.querySelectorAll('.the img[loading="eager"]')).toHaveLength(4);
  }, 20_000);

  it('keeps the list as it is under an open place, so the scroll position survives', () => {
    const { rerender } = render(<Harness floating compact />);
    rerender(<Harness floating compact level="vua" selected={many[0]} />);
    expect(document.querySelector('.kp__dai')).toBeNull();
    expect(document.querySelectorAll('.dd')).toHaveLength(80);
  });

  it('has the sort choice on wide screens, with the plan option only when there is a plan', () => {
    render(<Harness wide />);
    const options = () => within(screen.getByRole('combobox', { name: 'Xếp theo' })).getAllByRole('option').map((o) => o.textContent);
    expect(options()).toContain('Gần điểm đang có trong lịch');
    cleanup();
    render(<Harness wide plan={emptyPlan(3)} />);
    expect(options()).toEqual(['Nên đi trước', 'Gần Buôn Ma Thuột']);
  });

  it('offers to build a plan only when that is possible', () => {
    // `places` là danh sách đã lọc; tim lấy từ bộ nhớ.
    save([one.id, two.id]);
    const onBuildFrom = vi.fn();
    const Hearted = (props: Partial<ExploreAreaProps>) => <Harness onFilters={() => {}} filters={{ categories: [], needs: ['tim'] }} {...props} />;
    render(<Hearted onBuildFrom={onBuildFrom} />);
    fireEvent.click(button('Xếp lịch từ 2 điểm'));
    expect(onBuildFrom).toHaveBeenCalledWith([one.id, two.id]);
    cleanup();
    render(<Hearted />);
    expect(screen.queryByRole('button', { name: /^Xếp lịch từ/ })).toBeNull();
    cleanup();
    render(<Harness match friend={{ v: 1, ids: [one.id] }} allPlaces={[...many, one]} onBuildFrom={onBuildFrom} />);
    fireEvent.click(button('Xếp lịch từ 1 điểm chung'));
    expect(onBuildFrom).toHaveBeenLastCalledWith([one.id]);
    cleanup();
    render(<Harness match friend={{ v: 1, ids: [one.id] }} allPlaces={[...many, one]} />);
    expect(screen.queryByRole('button', { name: /^Xếp lịch từ/ })).toBeNull();
  });
});
