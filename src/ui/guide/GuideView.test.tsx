// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GUIDE } from '../../content/guide';
import { PLACES } from '../../data/places';
import { driveMinutes } from '../../lib/driveTime';
import { fmtMinutes } from '../../lib/format';
import GuideView from './GuideView';

const scroll = vi.fn();
const openPlace = vi.fn();
const changed = vi.fn();

beforeEach(() => {
  sessionStorage.clear();
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = scroll;
});

/** Địa chỉ giả: mục đang mở đi theo lời gọi onSectionChange. */
function Harness({ start = null as string | null, sections = GUIDE }) {
  const [id, setId] = useState(start);
  return (
    <GuideView
      sections={sections}
      sectionId={id}
      onSectionChange={(next) => {
        changed(next);
        setId(next);
      }}
      onOpenPlace={openPlace}
    />
  );
}

const title = (id: string) => GUIDE.find((s) => s.id === id)!.title;
const toggle = (id: string) => screen.getByRole('button', { name: new RegExp(`^${title(id)}`) });
const article = (container: HTMLElement, id: string) => container.querySelector<HTMLElement>(`[data-section="${id}"]`)!;
const search = (q: string) => fireEvent.change(screen.getByRole('searchbox'), { target: { value: q } });

describe('GuideView', () => {
  it('lists practical sections first, then culture, each with its summary', () => {
    const { container } = render(<Harness />);
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Thông tin cần cho chuyến đi',
      'Văn hoá và ứng xử',
    ]);
    const shown = [...container.querySelectorAll('[data-section]')].map((e) => e.getAttribute('data-section'));
    // "Ăn gì" và "Ngủ ở đâu" đứng ngay sau "Hỏi nhanh", còn lại giữ thứ tự cũ.
    const top = ['hoi-nhanh', 'an-gi', 'ngu-o-dau'];
    expect(shown).toEqual([...top, ...GUIDE.map((s) => s.id).filter((id) => !top.includes(id))]);
    for (const s of GUIDE) expect(article(container, s.id)).toHaveTextContent(s.summary);
  });

  it('has tel links for 113, 114 and 115', () => {
    render(<Harness />);
    for (const n of ['113', '114', '115'])
      expect(screen.getByRole('link', { name: new RegExp(n) })).toHaveAttribute('href', `tel:${n}`);
  });

  it('opens and closes a section with a disclosure button and reports it for the address', () => {
    render(<Harness />);
    const button = toggle('an-gi');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    const panel = document.getElementById(button.getAttribute('aria-controls')!)!;
    expect(panel).not.toBeVisible();
    fireEvent.click(button);
    expect(changed).toHaveBeenLastCalledWith('an-gi');
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(panel).toBeVisible();
    fireEvent.click(button);
    expect(changed).toHaveBeenLastCalledWith(null);
    expect(panel).not.toBeVisible();
  });

  it('keeps one section open at a time', () => {
    render(<Harness start="an-gi" />);
    fireEvent.click(toggle('voi'));
    expect(toggle('an-gi')).toHaveAttribute('aria-expanded', 'false');
    expect(toggle('voi')).toHaveAttribute('aria-expanded', 'true');
  });

  it('opens the section in the address, scrolls to it and focuses its heading', () => {
    const { container } = render(<Harness start="cong-chieng" />);
    expect(article(container, 'cong-chieng')).toHaveAttribute('aria-current', 'true');
    expect(container.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
    expect(toggle('cong-chieng')).toHaveFocus();
    expect(scroll.mock.contexts[0]).toBe(article(container, 'cong-chieng'));
  });

  it('shows just the list for an unknown or missing id', () => {
    const { container } = render(<Harness start="khong-co" />);
    expect(container.querySelector('[aria-expanded="true"]')).toBeNull();
    expect(scroll).not.toHaveBeenCalled();
  });

  it('shows blocks, the check date and source links named by site, not raw address', () => {
    const { container } = render(<Harness start="toi-bmt" />);
    const open = within(article(container, 'toi-bmt'));
    expect(open.getByRole('heading', { level: 5, name: 'Máy bay' })).toBeInTheDocument();
    expect(open.getByText(/^Kiểm tra ngày 24\/12\/2026/)).toBeInTheDocument();
    fireEvent.click(open.getByRole('button', { name: /^Nguồn \(/ }));
    const link = open.getByRole('link', { name: /grab\.com/ });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noreferrer noopener');
    expect(link.textContent).not.toContain('https://');
  });

  it('every section lists at least one source, and one without sources is left out', () => {
    for (const s of GUIDE) {
      const { container, unmount } = render(<Harness start={s.id} />);
      expect(container.querySelector(`[data-section="${s.id}"] .cn-nguon li a`)).not.toBeNull();
      unmount();
    }
    const { container } = render(<Harness sections={[{ ...GUIDE[0], sources: [] }, GUIDE[1]]} />);
    expect(article(container, GUIDE[0].id)).toBeNull();
  }, 30_000); // Dựng lần lượt mọi mục: máy đang bận thì quá 5 giây.

  it('renders culture markdown bullets and bold, and photos with their credit', () => {
    const { container } = render(<Harness start="nha-dai" />);
    const open = article(container, 'nha-dai');
    expect(open.querySelectorAll('.cn-bai li').length).toBeGreaterThan(1);
    expect(open.querySelector('.cn-bai strong')?.textContent).toBe('ngôi nhà dài');
    const photo = GUIDE.find((s) => s.id === 'nha-dai')!.photos![0];
    expect(within(open).getByRole('img', { name: photo.alt })).toHaveAttribute('src', photo.src);
    expect(within(open).getByRole('link', { name: new RegExp(photo.credit) })).toHaveAttribute('href', photo.sourceUrl);
  });

  it('has a button for each mentioned place that opens it', () => {
    const { container } = render(<Harness start="an-gi" />);
    const ids = GUIDE.find((s) => s.id === 'an-gi')!.blocks.flatMap((b) =>
      'items' in b ? b.items.flatMap((i) => i.placeIds ?? []) : [],
    );
    expect(ids.length).toBeGreaterThan(5);
    const buttons = [...article(container, 'an-gi').querySelectorAll<HTMLButtonElement>('.cn-diem button')];
    expect(buttons.map((b) => b.textContent)).toEqual(
      ids.map((id) => `Xem điểm: ${PLACES.find((p) => p.id === id)!.name}`),
    );
    buttons.forEach((b) => fireEvent.click(b));
    expect(openPlace.mock.calls).toEqual(ids.map((id) => [id]));
  });

  it('keeps focus in the search field when the open section comes back into the results', () => {
    render(<Harness start="an-gi" />);
    const box = screen.getByRole('searchbox');
    box.focus();
    scroll.mockClear();
    search('xyzq');
    search('');
    expect(toggle('an-gi')).toHaveAttribute('aria-expanded', 'true');
    expect(box).toHaveFocus();
    search('xyzq');
    fireEvent.click(screen.getByRole('button', { name: 'Xoá chữ đang tìm' }));
    expect(box).toHaveFocus();
    expect(scroll).not.toHaveBeenCalled();
  });

  it('keeps the sources behind a button with their count, the check date outside', () => {
    const { container } = render(<Harness start="di-lai" />);
    const count = GUIDE.find((s) => s.id === 'di-lai')!.sources.length;
    const open = within(article(container, 'di-lai'));
    const button = open.getByRole('button', { name: `Nguồn (${count})` });
    const list = document.getElementById(button.getAttribute('aria-controls')!)!;
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(list).not.toBeVisible();
    expect(open.getByText(/^Kiểm tra ngày 24\/12\/2026/)).toBeVisible();
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(list).toBeVisible();
    expect(within(list).getAllByRole('link')).toHaveLength(count);
  });

  it('makes phone numbers in the text callable', () => {
    render(<Harness start="di-lai" />);
    expect(screen.getByRole('link', { name: '0866 526 439' })).toHaveAttribute('href', 'tel:0866526439');
  });

  it('shows estimated driving times from BMT as a list in the getting-around section', () => {
    render(<Harness start="di-lai" />);
    const chart = screen.getByRole('list', { name: /ước tính/ });
    const rows = within(chart).getAllByRole('listitem');
    expect(rows.length).toBeGreaterThanOrEqual(5);
    expect(rows.length).toBeLessThanOrEqual(6);
    expect(rows.map((r) => r.textContent)).toContain(`Hồ Lắk${fmtMinutes(driveMinutes('bmt', 'ho-lak'))}`);
    expect(screen.getAllByRole('list', { name: /ước tính/ })).toHaveLength(1);
  });

  it('searches without diacritics and shows the matching line', () => {
    const { container } = render(<Harness />);
    search('xang e10');
    expect(container.querySelectorAll('[data-section]')).toHaveLength(2);
    expect(article(container, 'di-lai').querySelector('.cn-khop')).toHaveTextContent('Xăng E10 RON 95');
    expect(screen.getByRole('status')).toHaveTextContent('2 mục');
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(1);
    fireEvent.click(toggle('di-lai'));
    expect(toggle('di-lai')).toHaveAttribute('aria-expanded', 'true');
  });

  it('says when nothing matches and clears the search', () => {
    const { container } = render(<Harness />);
    search('xyzq');
    expect(container.querySelector('[data-section]')).toBeNull();
    expect(screen.getByText(/Không có mục nào nói về “xyzq”/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xoá tìm kiếm' }));
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(screen.getByRole('searchbox')).toHaveFocus();
    expect(container.querySelectorAll('[data-section]')).toHaveLength(GUIDE.length);
  });
});

describe('the search text', () => {
  it('is still there after leaving the area and coming back', () => {
    const first = render(<Harness />);
    search('xang');
    first.unmount();
    render(<Harness />);
    expect(screen.getByRole('searchbox')).toHaveValue('xang');
  });

  it('gives way when a link opens a section it would hide', () => {
    const first = render(<Harness />);
    search('qqqq');
    first.unmount();
    render(<Harness start="thoi-tiet" />);
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(toggle('thoi-tiet')).toHaveAttribute('aria-expanded', 'true');
  });
});

describe('a named place', () => {
  it('shows address, price, the day seen, a call link and the site by name', () => {
    render(<Harness start="ngu-o-dau" />);
    const hotel = screen.getByText('Khách sạn Sài Gòn - Ban Mê', { selector: 'strong' }).closest('li')!;
    expect(hotel).toHaveTextContent('01-03 Phan Chu Trinh');
    expect(hotel).toHaveTextContent('Xem ngày 26/12/2026');
    expect(within(hotel).getByRole('link', { name: '0262 3685 666' })).toHaveAttribute('href', 'tel:02623685666');
    expect(within(hotel).getByRole('link', { name: 'saigonbanmehotel.com.vn' })).toHaveAttribute('href', 'https://saigonbanmehotel.com.vn/');
  });
});
