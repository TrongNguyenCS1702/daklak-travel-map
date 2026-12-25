/**
 * Giao diện sáng, tối. Mặc định theo máy; bấm nút thì nhớ lựa chọn, bấm về đúng kiểu của máy thì lại theo máy.
 * Đoạn script trong index.html làm việc này một lần trước khi vẽ để khỏi chớp trắng: sửa ở đây thì sửa cả đó.
 */
import { useSyncExternalStore } from 'react';

export type Theme = 'sang' | 'toi';
const KEY = 'dl-giao-dien';
const THEME_COLOR: Record<Theme, string> = { sang: '#14372A', toi: '#143C2C' };
const listeners = new Set<() => void>();
/** Dùng khi máy không cho lưu. */
let picked: Theme | null = null;

function saved(): Theme | null {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === 'sang' || v === 'toi' ? v : null;
  } catch {
    return picked;
  }
}

/** Trình duyệt đang tự làm tối trang (Chrome, Edge): nền `canvas` của vùng sáng không còn trắng. */
function autoDarkened(): boolean {
  const probe = document.createElement('div');
  probe.style.cssText = 'display:none;background-color:canvas;color-scheme:light';
  document.documentElement.append(probe);
  const color = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return /^rgb\(/.test(color) && color !== 'rgb(255, 255, 255)';
}

const systemTheme = (): Theme =>
  window.matchMedia?.('(prefers-color-scheme: dark)').matches || autoDarkened() ? 'toi' : 'sang';

export const currentTheme = (): Theme => (document.documentElement.dataset.nen === 'toi' ? 'toi' : 'sang');

export function applyTheme(): void {
  const theme = saved() ?? systemTheme();
  document.documentElement.dataset.nen = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
  listeners.forEach((tell) => tell());
}

export function toggleTheme(): void {
  const next: Theme = currentTheme() === 'toi' ? 'sang' : 'toi';
  picked = next === systemTheme() ? null : next;
  try {
    if (picked) window.localStorage.setItem(KEY, picked);
    else window.localStorage.removeItem(KEY);
  } catch {
    /* không lưu được thì đổi cho lần mở này */
  }
  applyTheme();
}

/** Gọi một lần lúc mở trang: áp dụng rồi theo dõi máy đổi sáng tối và các tab khác. */
export function startTheme(): void {
  applyTheme();
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
  window.addEventListener('storage', (e) => {
    if (e.key === KEY || e.key === null) applyTheme();
  });
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useTheme = (): Theme => useSyncExternalStore(subscribe, currentTheme);
