// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PLACES } from '../../data/places';
import { emptyPlan, type Plan } from '../../lib/itinerary';
import PlanHeader from '../plan/PlanHeader';
import PrintPlan from './PrintPlan';

const plan: Plan = { ...emptyPlan(2), unscheduled: ['dray-nur'] };
plan.slots['1-sang'] = ['ho-lak'];
const name = (id: string) => PLACES.find((p) => p.id === id)!.name;
const fire = (type: string) => act(() => void window.dispatchEvent(new Event(type)));
const view = () => document.querySelector<HTMLElement>('.in');

afterEach(cleanup);

describe('PrintPlan', () => {
  it('is not on the page until the browser prints, and leaves afterwards', () => {
    render(<PrintPlan plan={plan} places={PLACES} />);
    expect(view()).toBeNull();
    fire('beforeprint');
    expect(view()!.parentElement).toBe(document.body);
    expect(view()).toHaveTextContent('Lịch trình Đắk Lắk, 2 ngày');
    expect(view()).toHaveTextContent(name('ho-lak'));
    expect(within(view()!).getByRole('heading', { name: 'Chưa xếp' })).toBeInTheDocument();
    expect(view()).toHaveTextContent(name('dray-nur'));
    // Chữ thấy được chỉ là địa chỉ trang; link đầy đủ nằm trong href.
    const link = view()!.querySelector('a')!;
    expect(link.getAttribute('href')).toContain('#p=');
    expect(link.textContent).toBe(`${window.location.host}/`);
    const foot = [...view()!.querySelectorAll('footer p')].map((p) => p.textContent);
    expect(foot[0]).toMatch(/^Giờ lái xe là ước tính\./);
    expect(foot[1]).toContain('Mở lịch này:');
    expect(view()!.querySelector('img, .mapview, nav')).toBeNull();
  });

  // iOS Safari bắn afterprint ngay, khi bản xem trước còn đang dựng.
  it('stays for a few seconds after afterprint, and while the page is hidden', () => {
    vi.useFakeTimers();
    const state = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    try {
      render(<PrintPlan plan={plan} places={PLACES} />);
      fire('beforeprint');
      fire('afterprint');
      act(() => void vi.advanceTimersByTime(4000));
      expect(view()).not.toBeNull();
      // In lại trong lúc chờ: không bị hẹn cũ gỡ mất.
      fire('beforeprint');
      act(() => void vi.advanceTimersByTime(10_000));
      expect(view()).not.toBeNull();
      state.mockReturnValue('hidden');
      fire('afterprint');
      act(() => void vi.advanceTimersByTime(10_000));
      expect(view()).not.toBeNull();
      state.mockReturnValue('visible');
      act(() => void document.dispatchEvent(new Event('visibilitychange')));
      act(() => void vi.advanceTimersByTime(5000));
      expect(view()).toBeNull();
    } finally {
      state.mockRestore();
      vi.useRealTimers();
    }
  });

  it('prints the plan currently on screen and says when it is not saved', () => {
    const { rerender } = render(<PrintPlan plan={emptyPlan(2)} places={PLACES} />);
    rerender(<PrintPlan plan={plan} places={PLACES} status="Lịch được gửi cho bạn" />);
    fire('beforeprint');
    expect(view()).toHaveTextContent(name('ho-lak'));
    expect(view()).toHaveTextContent('Lịch được gửi cho bạn');
  });
});

describe('"In lịch trình"', () => {
  const header = (p: Plan) => (
    <PlanHeader plan={p} desktop={false} expanded={false} onExpand={() => {}} onDays={() => {}} undoLabel={null}
      onUndo={() => {}} onDate={() => true} shareBase={() => 'x'} />
  );

  it('opens the print dialog', () => {
    const print = vi.fn();
    window.print = print;
    render(header(plan));
    fireEvent.click(screen.getByRole('button', { name: 'Chia sẻ' }));
    fireEvent.click(screen.getByRole('button', { name: 'In lịch trình' }));
    expect(print).toHaveBeenCalledOnce();
  });

  it('is not offered for an empty plan', () => {
    render(header(emptyPlan(2)));
    expect(screen.getByRole('button', { name: 'Chia sẻ' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'In lịch trình' })).toBeNull();
  });
});

it('ends every printed note with one full stop', () => {
  // Thứ Hai: bảo tàng nghỉ; quán xếp buổi sáng chưa tới giờ mở.
  const shut: Plan = { ...emptyPlan(2), startDate: '2027-01-18' };
  shut.slots['1-sang'] = ['ca-te-quan', 'bao-tang-dak-lak'];
  shut.slots['1-chieu'] = ['yok-don-voi', 'gia-long'];
  render(<PrintPlan plan={shut} places={PLACES} />);
  fire('beforeprint');
  const notes = [...view()!.querySelectorAll('p')].map((p) => p.textContent!).filter((t) => t.startsWith('Lưu ý:'));
  expect(notes.length).toBeGreaterThan(2);
  for (const note of notes) expect(note).toMatch(/[^.]\.$/);
});
