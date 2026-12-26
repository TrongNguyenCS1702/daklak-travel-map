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

  it('leaves a likes link in the address and says nothing', () => {
    open('#t=abc');
    const r = mount();
    expect(hash()).toBe('#t=abc');
    expect(r.current.route).toEqual({ area: 'kham-pha' });
    expect(r.current.missing).toBe('');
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

describe('a place opened from the food list of another place', () => {
  const list = { area: 'kham-pha' } as const;
  const lake = { area: 'kham-pha', placeId: 'ho-lak' } as const;
  const food = { area: 'kham-pha', placeId: 'pai-rlam' } as const;
  const other = { area: 'kham-pha', placeId: 'dray-nur' } as const;
  const opened = () => {
    const r = mount();
    act(() => r.current.navigate({ area: 'lich-trinh' }));
    act(() => r.current.navigate(lake));
    act(() => r.current.navigate(food, 640));
    return r;
  };

  it('Back returns to the first place, scrolled where it was', async () => {
    const r = opened();
    expect(r.current.scroll).toBeUndefined();
    act(() => window.history.back());
    await settled('#/kham-pha/ho-lak');
    await waitFor(() => expect(r.current.scroll).toBe(640));
    expect(r.current.from).toBe('#/lich-trinh');
  });

  it('close still returns to where the first place was opened from', async () => {
    const r = opened();
    expect(r.current.from).toBe('#/lich-trinh');
    act(() => r.current.close());
    await settled('#/lich-trinh');
  });

  it('a third place picked on the map replaces the second, and close still goes to the start', async () => {
    const r = opened();
    act(() => r.current.navigate(other));
    act(() => r.current.close());
    await settled('#/lich-trinh');
  });

  it('from a raised page, Back raises it again and close drops every layer', async () => {
    const r = mount();
    act(() => r.current.navigate(lake));
    act(() => r.current.expand());
    act(() => r.current.navigate(food, 80));
    expect(r.current.expanded).toBe(false);
    act(() => window.history.back());
    await waitFor(() => expect([r.current.expanded, r.current.scroll]).toEqual([true, 80]));
    act(() => r.current.navigate(food, 80));
    act(() => r.current.close());
    await settled('#/kham-pha');
    await waitFor(() => expect(r.current.route).toEqual(list));
  });
});

describe('a place raised to the high level', () => {
  const list = { area: 'kham-pha' } as const;
  const place = { area: 'kham-pha', placeId: 'ho-lak' } as const;
  const other = { area: 'kham-pha', placeId: 'dray-nur' } as const;
  type R = ReturnType<typeof mount>;
  const at = (r: R, h: string, expanded = false) =>
    waitFor(() => {
      expect(hash()).toBe(h);
      expect(r.current.expanded).toBe(expanded);
    });
  const back = () => act(() => window.history.back());
  /** Vào từ Cẩm nang để còn một mục đứng dưới danh sách mà lùi tới. */
  const raised = () => {
    open('#/cam-nang');
    const r = mount();
    act(() => r.current.navigate(list));
    act(() => r.current.navigate(place));
    act(() => r.current.expand());
    return r;
  };

  it('the explore tab removes both layers: lowering the list and Back do not reopen it', async () => {
    const r = raised();
    act(() => r.current.navigate(list));
    await at(r, '#/kham-pha');
    act(() => r.current.expand());
    act(() => r.current.collapse());
    await at(r, '#/kham-pha');
    back();
    await at(r, '#/cam-nang');
  });

  it.each(['lich-trinh', 'cam-nang', 'chuan-bi'] as const)('tab %s, then Back unwinds one layer at a time', async (area) => {
    const r = raised();
    act(() => r.current.navigate({ area }));
    await at(r, `#/${area}`);
    back();
    await at(r, '#/kham-pha/ho-lak', true);
    back();
    await at(r, '#/kham-pha/ho-lak');
    back();
    await at(r, '#/kham-pha');
  });

  it('another place, then close, shows the list and not the previous place', async () => {
    const r = raised();
    act(() => r.current.navigate(other));
    await at(r, '#/kham-pha/dray-nur');
    act(() => r.current.close());
    await at(r, '#/kham-pha');
    back();
    await at(r, '#/cam-nang');
  });

  it('another place, then Back, shows the list', async () => {
    const r = raised();
    act(() => r.current.navigate(other));
    await at(r, '#/kham-pha/dray-nur');
    back();
    await at(r, '#/kham-pha');
  });

  it('opened from the itinerary, the explore tab leaves no detail behind', async () => {
    const r = mount();
    act(() => r.current.navigate({ area: 'lich-trinh' }));
    act(() => r.current.navigate(place));
    act(() => r.current.expand());
    act(() => r.current.navigate(list));
    await at(r, '#/kham-pha');
    back();
    await at(r, '#/lich-trinh');
  });

  it('deep link: the explore tab, then Back, does not return to the place', async () => {
    open('#/cam-nang');
    window.history.pushState(null, '', '/#/kham-pha/ho-lak');
    const r = mount();
    act(() => r.current.expand());
    act(() => r.current.navigate(list));
    await at(r, '#/kham-pha');
    back();
    await at(r, '#/cam-nang');
  });
});

describe('Hôm nay và Cả chuyến', () => {
  const back = () => act(() => new Promise<void>((done) => { window.addEventListener('popstate', () => done(), { once: true }); window.history.back(); }));
  const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 40)));
  const board = () => {
    window.history.replaceState(null, '', '/#/kham-pha');
    const { result } = renderHook(() => useRoute());
    act(() => result.current.navigate({ area: 'lich-trinh' }));
    return result;
  };

  it('Back from Today returns to the whole trip it was opened from', async () => {
    const nav = board();
    act(() => nav.current.navigate({ area: 'lich-trinh', today: true }));
    await back();
    expect(window.location.hash).toBe('#/lich-trinh');
    await back();
    expect(window.location.hash).toBe('#/kham-pha');
  });

  it('"Cả chuyến" steps back instead of piling up history, even to another day', async () => {
    const nav = board();
    act(() => nav.current.navigate({ area: 'lich-trinh', today: true }));
    act(() => nav.current.navigate({ area: 'lich-trinh', day: 2 }));
    await settle();
    expect(window.location.hash).toBe('#/lich-trinh/ngay-2');
    expect(nav.current.route).toEqual({ area: 'lich-trinh', day: 2 });
    await back();
    expect(window.location.hash).toBe('#/kham-pha');
  });

  it('a page opened straight on Today leaves as usual', () => {
    window.history.replaceState(null, '', '/#/lich-trinh/hom-nay');
    const { result } = renderHook(() => useRoute());
    const length = window.history.length;
    act(() => result.current.navigate({ area: 'lich-trinh' }));
    expect(window.history.length).toBe(length);
    expect((window.history.state as { dl?: { i: number } } | null)?.dl?.i ?? 0).toBe(0);
  });
});
