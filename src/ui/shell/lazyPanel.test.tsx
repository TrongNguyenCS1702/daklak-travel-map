// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import lazyPanel from './lazyPanel';

afterEach(cleanup);

const Board = ({ word }: { word: string }) => <p>Bảng {word}</p>;
const flush = () => act(async () => {});

describe('lazyPanel', () => {
  it('shows a quiet placeholder with the area name, then the panel', async () => {
    const Panel = lazyPanel(() => Promise.resolve({ default: Board }), 'Cẩm nang');
    render(<Panel word="một" />);
    expect(screen.getByRole('heading', { name: 'Cẩm nang' })).toBeInTheDocument();
    await flush();
    expect(screen.getByText('Bảng một')).toBeInTheDocument();
  });

  it('renders at once, without a placeholder, after preloading', async () => {
    const load = vi.fn(() => Promise.resolve({ default: Board }));
    const Panel = lazyPanel(load, 'Cẩm nang');
    await Panel.preload();
    await Panel.preload();
    render(<Panel word="hai" />);
    expect(screen.getByText('Bảng hai')).toBeInTheDocument();
    expect(load).toHaveBeenCalledOnce();
  });

  it('says so when the file fails to load, can retry, then offers a reload', async () => {
    let fail = true;
    const load = vi.fn(() => (fail ? Promise.reject(new Error('mạng')) : Promise.resolve({ default: Board })));
    const Panel = lazyPanel(load, 'Chuẩn bị');
    await expect(Panel.preload()).resolves.toBeUndefined();
    render(<Panel word="ba" />);
    await flush();
    expect(screen.getByRole('alert')).toHaveTextContent('Chưa tải được phần này. Kiểm tra mạng rồi thử lại.');
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    await flush();
    expect(screen.getByRole('button', { name: 'Tải lại trang' })).toBeInTheDocument();
    fail = false;
    cleanup();
    render(<Panel word="ba" />);
    await flush();
    expect(screen.getByText('Bảng ba')).toBeInTheDocument();
  });

  it('does not offer to reload into an error page while offline', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const Panel = lazyPanel<object>(() => Promise.reject(new Error('mạng')), 'Cẩm nang');
    render(<Panel />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    await flush();
    expect(screen.getByRole('alert')).toHaveTextContent('Đang mất mạng. Có mạng lại thì bấm Thử lại.');
    expect(screen.queryByRole('button', { name: 'Tải lại trang' })).toBeNull();
    online.mockReturnValue(true);
    act(() => void window.dispatchEvent(new Event('online')));
    expect(screen.getByRole('button', { name: 'Tải lại trang' })).toBeInTheDocument();
    online.mockRestore();
  });

  it('recovers by itself when a later preload gets the file', async () => {
    let fail = true;
    const Panel = lazyPanel<{ word: string }>(() => (fail ? Promise.reject(new Error('mạng')) : Promise.resolve({ default: Board })), 'Chuẩn bị');
    render(<Panel word="bốn" />);
    await flush();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fail = false;
    await act(() => Panel.preload());
    expect(screen.getByText('Bảng bốn')).toBeInTheDocument();
  });
});
