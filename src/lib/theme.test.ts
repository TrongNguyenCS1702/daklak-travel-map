// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyTheme, currentTheme, toggleTheme } from './theme';

const system = (dark: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: dark, addEventListener() {} }));
beforeEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('theme', () => {
  it('follows the device until the user picks', () => {
    system(true);
    applyTheme();
    expect(currentTheme()).toBe('toi');
    system(false);
    applyTheme();
    expect(currentTheme()).toBe('sang');
    expect(localStorage.length).toBe(0);
  });

  it('remembers a pick, and follows the device again when the pick matches it', () => {
    system(false);
    applyTheme();
    toggleTheme();
    expect(currentTheme()).toBe('toi');
    expect(localStorage.getItem('dl-giao-dien')).toBe('toi');
    applyTheme();
    expect(currentTheme()).toBe('toi');
    toggleTheme();
    expect(currentTheme()).toBe('sang');
    expect(localStorage.getItem('dl-giao-dien')).toBeNull();
  });

  it('goes dark when the browser darkens pages by itself', () => {
    system(false);
    const real = window.getComputedStyle.bind(window);
    const spy = vi.spyOn(window, 'getComputedStyle').mockImplementation((e) =>
      (e as HTMLElement).style.colorScheme === 'light' || (e as HTMLElement).style.display === 'none'
        ? ({ backgroundColor: 'rgb(18, 18, 18)' } as CSSStyleDeclaration)
        : real(e),
    );
    applyTheme();
    expect(currentTheme()).toBe('toi');
    spy.mockRestore();
  });

  it('ignores a damaged saved value', () => {
    system(false);
    localStorage.setItem('dl-giao-dien', 'tím');
    applyTheme();
    expect(currentTheme()).toBe('sang');
  });
});
