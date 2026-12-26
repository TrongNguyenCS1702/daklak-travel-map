/**
 * `virtual:video-thay-anh`: mã các điểm không có ảnh mà có video, tính từ dữ liệu lúc build. Thẻ và trang chi tiết
 * cần biết ngay từ gói đầu; danh sách video đầy đủ (videos.json) vẫn chỉ tải khi mở trang chi tiết.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

const ID = 'virtual:video-thay-anh';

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
    resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
    load(id) {
      if (id !== `\0${ID}`) return;
      const data = (name: string) => {
        const file = path.resolve(root, 'src/data', name);
        this.addWatchFile(file);
        return JSON.parse(readFileSync(file, 'utf8'));
      };
      const ids = videoOnly({ places: data('places.json'), details: data('placeDetails.json'), videos: data('videos.json') });
      return `export default ${JSON.stringify(ids.join(' '))}.split(' ');`;
    },
  };
}
