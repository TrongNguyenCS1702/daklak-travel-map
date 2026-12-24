// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useShellSheet } from './useShellSheet';

const nav = (expanded: boolean) => ({ expanded, expand: vi.fn(), collapse: vi.fn() });
const route = { area: 'kham-pha' } as const;

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('useShellSheet', () => {
  it('measures the content area, so the tab bar, safe area and notice are all excluded', () => {
    const main = document.createElement('main');
    main.className = 'khung__chinh';
    let height = 700;
    Object.defineProperty(main, 'clientHeight', { get: () => height });
    document.body.append(main);
    const n = nav(false);
    const { result } = renderHook(() => useShellSheet(route, n));
    expect(result.current.heights.cao).toBe(700 - 74);
    height = 640;
    act(() => void window.dispatchEvent(new Event('resize')));
    expect(result.current.heights.cao).toBe(640 - 74);
  });

  it('drops the high layer when the screen is wide enough to have no sheet', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    const n = nav(true);
    renderHook(() => useShellSheet(route, n));
    expect(n.collapse).toHaveBeenCalledTimes(1);
  });
});

describe('useShellSheet on a wide screen', () => {
  it('leaves a high entry alone when it is reached again by Forward', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    const collapse = vi.fn();
    const { rerender } = renderHook(({ expanded }) => useShellSheet(route, { expanded, expand: vi.fn(), collapse }), {
      initialProps: { expanded: false },
    });
    rerender({ expanded: true });
    expect(collapse).not.toHaveBeenCalled();
  });
});
