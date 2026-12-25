// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PLACES, VISIBLE_PLACES } from '../data/places';
import { LIKES_KEY } from './likes';
import { useLikes } from './useLikes';

const [a, b] = VISIBLE_PLACES.map((p) => p.id);
const mount = () => renderHook(() => useLikes()).result;
const saved = () => JSON.parse(localStorage.getItem(LIKES_KEY)!);
const otherTab = (value: string | null) => {
  if (value === null) localStorage.removeItem(LIKES_KEY);
  else localStorage.setItem(LIKES_KEY, value);
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key: LIKES_KEY })));
};

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('useLikes', () => {
  it('toggles, names, saves, and shows the same state everywhere', () => {
    const one = mount();
    const two = mount();
    expect(one.current.likes).toEqual({ v: 1, ids: [] });
    act(() => one.current.toggle(a));
    act(() => two.current.setName('Lan '));
    expect(one.current.likes).toEqual({ v: 1, name: 'Lan ', ids: [a] });
    expect(two.current.likes).toBe(one.current.likes);
    expect(saved()).toEqual(one.current.likes);
    act(() => one.current.setName(''));
    act(() => one.current.toggle(a));
    expect(saved()).toEqual({ v: 1, ids: [] });
  });

  it('ignores ids that are unknown or hidden', () => {
    const r = mount();
    act(() => r.current.toggle('khong-co'));
    const hidden = PLACES.find((p) => p.hidden);
    if (hidden) act(() => r.current.toggle(hidden.id));
    expect(r.current.likes.ids).toEqual([]);
  });

  it('follows another tab', () => {
    const r = mount();
    otherTab(JSON.stringify({ v: 1, ids: [b] }));
    expect(r.current.likes.ids).toEqual([b]);
    otherTab(null);
    expect(r.current.likes.ids).toEqual([]);
  });

  it('still works when the browser refuses to save', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const r = mount();
    act(() => r.current.toggle(a));
    act(() => r.current.toggle(b));
    expect(r.current.likes.ids).toEqual([a, b]);
  });

  it('still works when storage cannot be touched at all', () => {
    const r = mount();
    otherTab(null); // bỏ bản chưa lưu của test trước, để lần đọc sau thật sự đụng bộ nhớ
    const spies = (['getItem', 'setItem'] as const).map((method) =>
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error('SecurityError');
      }),
    );
    act(() => r.current.toggle(a));
    for (const spy of spies) expect(spy).toHaveBeenCalled();
    expect(r.current.likes.ids).toEqual([a]);
    act(() => r.current.toggle(a));
    expect(r.current.likes.ids).toEqual([]);
  });

  it('never writes an unknown id', () => {
    const r = mount();
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    act(() => r.current.toggle('khong-co'));
    expect(spy).not.toHaveBeenCalled();
  });
});
