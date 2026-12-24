// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import UndoToast from './UndoToast';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const show = (over: Partial<Parameters<typeof UndoToast>[0]> = {}) => {
  const props = { message: { key: 1, text: 'Đã bỏ Hồ Lắk.', undo: true }, onUndo: vi.fn(), onClose: vi.fn(), ...over };
  return { ...render(<UndoToast {...props} />), props };
};
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('UndoToast', () => {
  it('has its live region before any text, without a button inside, and takes no focus', () => {
    const { rerender, props } = show({ message: null });
    const live = screen.getByRole('status');
    expect(live).toHaveTextContent('');
    rerender(<UndoToast {...props} message={{ key: 1, text: 'Đã bỏ Hồ Lắk.', undo: true }} />);
    expect(screen.getByRole('status')).toBe(live);
    expect(live).toHaveTextContent('Đã bỏ Hồ Lắk.');
    expect(live.querySelector('button')).toBeNull();
    expect(document.activeElement).toBe(document.body);
    fireEvent.click(screen.getByRole('button', { name: 'Hoàn tác' }));
    expect(props.onUndo).toHaveBeenCalled();
  });
  it('closes after 8 seconds, not counting time under the pointer or focus', () => {
    const { props } = show();
    wait(7000);
    fireEvent.pointerEnter(screen.getByTestId('toast'));
    wait(20000);
    expect(props.onClose).not.toHaveBeenCalled();
    fireEvent.pointerLeave(screen.getByTestId('toast'));
    fireEvent.focus(screen.getByRole('button', { name: 'Hoàn tác' }));
    wait(20000);
    expect(props.onClose).not.toHaveBeenCalled();
    fireEvent.blur(screen.getByRole('button', { name: 'Hoàn tác' }));
    wait(900);
    expect(props.onClose).not.toHaveBeenCalled();
    wait(200);
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });
  it('Ctrl+Z undoes outside text fields only', () => {
    const { props } = show();
    render(<input aria-label="ô" />);
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'z', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true, shiftKey: true });
    expect(props.onUndo).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: 'Z', metaKey: true });
    expect(props.onUndo).toHaveBeenCalledTimes(2);
  });
});
