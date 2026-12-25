/** Phần thuần của plugin service worker (scripts/sw-plugin.ts). */

type WithPhotos = { photos?: { src: string }[] };
const small = (src: string) => src.replace(/^photos\/(.*)\.webp$/, 'photos/small/$1-480.webp');

/**
 * Ảnh nhỏ không giữ sẵn: ảnh từ thứ hai của một điểm (placeDetails.json), tải khi mở trang. Ảnh đang làm ảnh
 * đầu của điểm khác hay ảnh Cẩm nang thì vẫn giữ.
 */
export function laterPhotos(places: WithPhotos[], details: Record<string, WithPhotos>, guide: unknown): string[] {
  const keep = new Set(places.flatMap((p) => (p.photos ?? []).slice(0, 1).map((ph) => ph.src)));
  JSON.stringify(guide, (key, value) => {
    if (key === 'src') keep.add(value as string);
    return value as unknown;
  });
  const later = Object.values(details).flatMap((d) => (d.photos ?? []).map((ph) => ph.src));
  return [...new Set(later.filter((src) => !keep.has(src)).map(small))];
}

/** Đủ cho bốn khu khi mất mạng; MapLibre và ảnh lớn để giữ dần lúc dùng. */
export function precacheList(files: string[], skip: string[] = []): string[] {
  return files
    .filter(
      (f) =>
        f === 'index.html' ||
        f === 'favicon.svg' ||
        /^assets\/(?!maplibre).*\.(js|css|woff2)$/.test(f) ||
        (/^photos\/small\/.*-480\.webp$/.test(f) && !skip.includes(f)),
    )
    .map((f) => (f === 'index.html' ? './' : f))
    .sort();
}

export const swSource = (template: string, config: { build: string; entry: string; files: string[] }): string =>
  `self.__CONFIG = ${JSON.stringify(config)};\n${template}`;
