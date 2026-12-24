// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import OfflineNotice from './OfflineNotice';

const OFF = 'Đang mất mạng. Lịch, cẩm nang và số khẩn cấp vẫn xem được; bản đồ có thể trống.';
const online = (value: boolean) => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(value);
  act(() => void window.dispatchEvent(new Event(value ? 'online' : 'offline')));
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('OfflineNotice', () => {
  it('shows one line while offline, in a status region that is always there', () => {
    render(<OfflineNotice watch={() => {}} />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    online(false);
    expect(screen.getByRole('status')).toHaveTextContent(OFF);
    online(true);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('offers to reload when a new version is waiting', () => {
    const apply = vi.fn();
    render(<OfflineNotice watch={(found) => found(apply)} />);
    expect(screen.getByRole('status')).toHaveTextContent('Có bản mới.');
    const button = screen.getByRole('button', { name: 'Tải lại' });
    expect(screen.getByRole('status')).not.toContainElement(button);
    fireEvent.click(button);
    expect(apply).toHaveBeenCalledOnce();
  });
});
