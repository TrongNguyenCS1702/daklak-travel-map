// Tạo ảnh nhỏ (rộng 480 và 960) cho ảnh địa điểm, ghi bề rộng thật ra src/data/photoSizes.json.
// Dùng: npm run build:photos (chạy lại sau khi thêm hay đổi ảnh).
import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readPlaces } from './place-photos.mjs';

const places = readPlaces();
const sources = [...new Set(places.flatMap((p) => p.photos.map((ph) => ph.src)))].sort();
mkdirSync('public/photos/small', { recursive: true });

const sizes = {};
let before = 0;
const after = { 480: 0, 960: 0 };
for (const src of sources) {
  const input = readFileSync(path.join('public', src));
  before += input.length;
  const name = path.basename(src, '.webp');
  sizes[src] = [];
  for (const width of [480, 960]) {
    const info = await sharp(input)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 68, effort: 6 })
      .toFile(`public/photos/small/${name}-${width}.webp`);
    sizes[src].push(info.width);
    after[width] += info.size;
  }
}
writeFileSync('src/data/photoSizes.json', JSON.stringify(sizes, null, 2) + '\n');
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
console.log(`${sources.length} ảnh: gốc ${kb(before)}, cỡ 480 ${kb(after[480])}, cỡ 960 ${kb(after[960])}`);
