// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addToSlot, emptyPlan, type Plan } from '../../lib/itinerary';
import { PLACES } from '../../data/places';
import PlanView from '../plan/PlanView';
import IcsButton from './IcsButton';

const name = 'Thêm vào lịch của điện thoại (.ics)';
const filled: Plan = addToSlot(emptyPlan(2), 'ho-lak', '1-sang');
const button = () => screen.getByRole('button', { name });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('IcsButton', () => {
  it('is off without a start date, and says why', () => {
    render(<IcsButton plan={filled} />);
    expect(button()).toBeDisabled();
    expect(button()).toHaveAccessibleDescription('Chọn ngày đi trước thì mới thêm được.');
  });

  it('is off when the plan has nothing in it, and says why', () => {
    render(<IcsButton plan={{ ...emptyPlan(2), startDate: '2027-01-15', unscheduled: ['ho-lak'] }} />);
    expect(button()).toBeDisabled();
    expect(button()).toHaveAccessibleDescription('Lịch chưa có mục nào để thêm.');
  });

  it('downloads a calendar file', async () => {
    let file: Blob | undefined;
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (b: Blob) => ((file = b), 'blob:x'), revokeObjectURL: () => {} }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('chuyen-dak-lak.ics');
    });
    render(<IcsButton plan={{ ...filled, startDate: '2027-01-15' }} />);
    fireEvent.click(button());
    expect(click).toHaveBeenCalledOnce();
    expect(file!.type).toBe('text/calendar;charset=utf-8');
    expect(await file!.text()).toContain('SUMMARY:Hồ Lắk: thuyền độc mộc');
    expect(screen.getByRole('status')).toHaveTextContent('Đã tải file');
  });
});

describe('in Lịch trình', () => {
  it('is on the board too', () => {
    const nothing = () => {};
    render(
      <PlanView plan={filled} places={PLACES} trial={false} desktop={false} day={1} onDay={nothing} onChange={nothing} onAccept={nothing} onStartEmpty={nothing} onPreviewDays={nothing} onOpenPlace={nothing} />,
    );
    expect(button()).toBeDisabled();
  });
});
