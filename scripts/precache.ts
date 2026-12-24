/** Phần thuần của plugin service worker (scripts/sw-plugin.ts). */

/** Đủ cho bốn khu khi mất mạng; MapLibre và ảnh lớn để giữ dần lúc dùng. */
export function precacheList(files: string[]): string[] {
  return files
    .filter(
      (f) =>
        f === 'index.html' ||
        f === 'favicon.svg' ||
        /^assets\/(?!maplibre).*\.(js|css|woff2)$/.test(f) ||
        /^photos\/small\/.*-480\.webp$/.test(f),
    )
    .map((f) => (f === 'index.html' ? './' : f))
    .sort();
}

export const swSource = (template: string, config: { build: string; entry: string; files: string[] }): string =>
  `self.__CONFIG = ${JSON.stringify(config)};\n${template}`;
