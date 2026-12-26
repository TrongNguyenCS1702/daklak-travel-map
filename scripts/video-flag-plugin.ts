/**
 * `virtual:video-thay-anh`: mã các điểm không có ảnh mà có video, tính từ dữ liệu lúc build. Thẻ và trang chi tiết
 * cần biết ngay từ gói đầu; danh sách video đầy đủ (videos.json) vẫn chỉ tải khi mở trang chi tiết.
 *
 * `virtual:gio-nang`: giờ nắng đẹp của từng điểm (placeDetails.json), để hàng tóm tắt đầu trang hiện ngay, không
 * chen vào sau làm trang nhảy.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

const ID = 'virtual:video-thay-anh';
const LIGHT_ID = 'virtual:gio-nang';

export const goodLights = (details: Record<string, { checkin?: { light?: string } }>): Record<string, string> =>
  Object.fromEntries(Object.entries(details).flatMap(([id, d]) => (d.checkin?.light ? [[id, d.checkin.light]] : [])));

interface Inputs {
  places: { id: string; photos?: unknown[] }[];
  details: Record<string, { photos?: unknown[] }>;
  videos: Record<string, unknown>;
}

export const videoOnly = ({ places, details, videos }: Inputs): string[] =>
  places.filter((p) => !p.photos?.length && !details[p.id]?.photos?.length && [videos[p.id] ?? []].flat().length > 0).map((p) => p.id);

export default function videoFlags(): Plugin {
  let root = '';
  return {
    name: 'daklak-video-flags',
    configResolved(config) {
      root = config.root;
    },
    resolveId: (id) => (id === ID || id === LIGHT_ID ? `\0${id}` : undefined),
    load(id) {
      if (id !== `\0${ID}` && id !== `\0${LIGHT_ID}`) return;
      const data = (name: string) => {
        const file = path.resolve(root, 'src/data', name);
        this.addWatchFile(file);
        return JSON.parse(readFileSync(file, 'utf8'));
      };
      if (id === `\0${LIGHT_ID}`) return `export default ${JSON.stringify(goodLights(data('placeDetails.json')))};`;
      const ids = videoOnly({ places: data('places.json'), details: data('placeDetails.json'), videos: data('videos.json') });
      return `export default ${JSON.stringify(ids.join(' '))}.split(' ');`;
    },
  };
}
