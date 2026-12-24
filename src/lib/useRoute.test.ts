// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRoute } from './useRoute';

const open = (hash: string) => window.history.replaceState(null, '', `/${hash}`);
const hash = () => window.location.hash;
const settled = (h: string) => waitFor(() => expect(hash()).toBe(h));
const mount = () => renderHook(() => useRoute()).result;

beforeEach(() => open('#/kham-pha'));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('useRoute', () => {
  it('replaces an invalid hash without adding a history entry', () => {
    open('#/sai');
    const push = vi.spyOn(window.history, 'pushState');
    const r = mount();
    expect(hash()).toBe('#/kham-pha');
    expect(r.current.route).toEqual({ area: 'kham-pha' });
    expect(push).not.toHaveBeenCalled();
  });

  it('keeps a shared link hash and shows the itinerary', () => {
    open('#p=abc');
    const r = mount();
    expect(hash()).toBe('#p=abc');
    expect(r.current.route.area).toBe('lich-trinh');
  });

  it('pushes when opening a place; closing goes back instead of stacking', async () => {
    const r = mount();
    const push = vi.spyOn(window.history, 'pushState');
    act(() => r.current.navigate({ area: 'kham-pha', placeId: 'ho-lak' }));
    expect(push).toHaveBeenCalledTimes(1);
    const back = vi.spyOn(window.history, 'go');
    act(() => r.current.close());
    act(() => r.current.close()); // bấm đúp không được lùi hai lần
    expect(back).toHaveBeenCalledTimes(1);
    await settled('#/kham-pha');
    await waitFor(() => expect(r.current.route).toEqual({ area: 'kham-pha' }));
  });

  it('switching between places keeps a single detail layer', async () => {
    const r = mount();
    act(() => r.current.navigate({ area: 'kham-pha', placeId: 'ho-lak' }));
    act(() => r.current.navigate({ area: 'kham-pha', placeId: 'dray-nur' }));
    act(() => r.current.close());
    await settled('#/kham-pha');
  });

  it('closing a place opened from the itinerary returns there', async () => {
    const r = mount();
    act(() => r.current.navigate({ area: 'lich-trinh' }));
    act(() => r.current.navigate({ area: 'kham-pha', placeId: 'ho-lak' }));
    act(() => r.current.close());
    await settled('#/lich-trinh');
  });

  it('but the explore tab on that place opens the explore list', () => {
    const r = mount();
    act(() => r.current.navigate({ area: 'lich-trinh' }));
    act(() => r.current.navigate({ area: 'kham-pha', placeId: 'ho-lak' }));
    act(() => r.current.navigate({ area: 'kham-pha' }));
    expect(hash()).toBe('#/kham-pha');
    expect(r.current.route).toEqual({ area: 'kham-pha' });
  });

  it('closes a deep-linked place without leaving the page', () => {
    open('#/kham-pha/ho-lak');
    const go = vi.spyOn(window.history, 'go');
    const r = mount();
    act(() => r.current.close());
    expect(go).not.toHaveBeenCalled();
    expect(hash()).toBe('#/kham-pha');
  });

  it('changing area pushes and Back returns', async () => {
    const r = mount();
    act(() => r.current.navigate({ area: 'cam-nang' }));
    act(() => window.history.back());
    await waitFor(() => expect(r.current.route).toEqual({ area: 'kham-pha' }));
  });

  it('choosing another day replaces', () => {
    const r = mount();
    act(() => r.current.navigate({ area: 'lich-trinh' }));
    const push = vi.spyOn(window.history, 'pushState');
    act(() => r.current.navigate({ area: 'lich-trinh', day: 2 }));
    expect(push).not.toHaveBeenCalled();
    expect(hash()).toBe('#/lich-trinh/ngay-2');
  });

  it('the high sheet is a layer: Back lowers it before leaving', async () => {
    const r = mount();
    act(() => r.current.navigate({ area: 'lich-trinh' }));
    act(() => r.current.expand());
    act(() => r.current.expand());
    expect(r.current.expanded).toBe(true);
    act(() => window.history.back());
    await waitFor(() => expect(r.current.expanded).toBe(false));
    expect(hash()).toBe('#/lich-trinh');
  });

  it('collapse removes the high-sheet entry', async () => {
    const r = mount();
    act(() => r.current.expand());
    act(() => r.current.collapse());
    await waitFor(() => expect(r.current.expanded).toBe(false));
    expect(window.history.state?.dl?.cao ?? false).toBe(false);
  });

  it('closing a place from the high sheet drops both layers at once', async () => {
    const r = mount();
    act(() => r.current.navigate({ area: 'kham-pha', placeId: 'ho-lak' }));
    act(() => r.current.expand());
    act(() => r.current.close());
    await settled('#/kham-pha');
    await waitFor(() => expect(r.current.expanded).toBe(false));
  });

  it('follows a hash typed by hand, correcting a bad one', async () => {
    const r = mount();
    act(() => {
      window.location.hash = '#/chuan-bi';
    });
    await waitFor(() => expect(r.current.route.area).toBe('chuan-bi'));
    act(() => {
      window.location.hash = '#/linh-tinh';
    });
    await settled('#/kham-pha');
  });
});
