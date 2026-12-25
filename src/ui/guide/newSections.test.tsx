// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GuideView from './GuideView';

const openPlace = vi.fn();
const scroll = vi.fn();

function Harness() {
  const [id, setId] = useState<string | null>(null);
  return <GuideView sectionId={id} onSectionChange={setId} onOpenPlace={openPlace} />;
}
const search = (q: string) => fireEvent.change(screen.getByRole('searchbox'), { target: { value: q } });
const shown = () => [...document.querySelectorAll<HTMLElement>('[data-section]')].map((e) => e.dataset.section);
const jump = (name: string) => fireEvent.click(within(screen.getByRole('list', { name: 'Xem nhanh' })).getByRole('button', { name }));
const section = (id: string) => within(document.querySelector<HTMLElement>(`[data-section="${id}"]`)!);

beforeEach(() => {
  sessionStorage.clear();
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = scroll;
});
afterEach(cleanup);

describe('Cẩm nang, the new parts', () => {
  it('jumps to questions, lodging by price, gifts and Tết', () => {
    render(<Harness />);
    jump('Câu hay hỏi');
    expect(section('hoi-nhanh').getByText('Có cần thuê ô tô không?')).toBeInTheDocument();
    jump('Mua gì về');
    expect(section('mua-gi-ve').getByText('Cà phê Buôn Ma Thuột')).toBeInTheDocument();
    jump('Tết, lễ hội');
    const events = section('thoi-tiet').getByRole('heading', { name: 'Tết và mùa cà phê 2027' });
    expect(scroll.mock.contexts).toContain(events.parentElement);
  });

  it('scrolls to the section again when it is already open', () => {
    render(<Harness />);
    jump('Câu hay hỏi');
    scroll.mockClear();
    jump('Câu hay hỏi');
    expect(scroll.mock.contexts).toContain(document.querySelector('[data-section="hoi-nhanh"]'));
  });

  it('keeps each answer closed until asked for, and opens the one a search finds', () => {
    render(<Harness />);
    jump('Câu hay hỏi');
    const answer = () => section('hoi-nhanh').getByText('Có cần thuê ô tô không?').closest('details')!;
    expect(answer().open).toBe(false);
    search('thue o to');
    expect(answer().open).toBe(true);
  });

  it('groups places to sleep by the lowest price of a night and opens one', () => {
    render(<Harness />);
    jump('Ngủ theo giá');
    const bed = section('ngu-o-dau');
    const group = (name: string) => within(bed.getByRole('list', { name }));
    expect(group('Dưới 500.000đ một đêm').getByRole('button', { name: /Đòn Gánh Homestay/ })).toHaveTextContent('400.000–500.000đ');
    expect(group('Từ 1,5 triệu một đêm').getByRole('button', { name: /Lak Tented Camp/ })).toBeInTheDocument();
    fireEvent.click(group('Dưới 500.000đ một đêm').getByRole('button', { name: /Nhà khách/ }));
    expect(openPlace).toHaveBeenCalledWith('nha-khach-yok-don');
    expect(group('Chưa có giá, gọi hỏi').getAllByRole('button').length).toBeGreaterThan(3);
  });

  it.each([
    ['thue o to', 'hoi-nhanh'],
    ['mac ca', 'mua-gi-ve'],
    ['don ganh', 'ngu-o-dau'],
    ['le hoi', 'thoi-tiet'],
  ])('finds "%s" without accents', (query, id) => {
    render(<Harness />);
    search(query);
    expect(shown()).toContain(id);
  });
});
