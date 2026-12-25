// Nén các ảnh đã duyệt (docs/research/2026-12-26/anh-duyet.json) vào public/photos và ghi vào dữ liệu.
// Chỉ dùng ảnh có trong file duyệt. Chạy lại được: ảnh đã có (cùng sourceUrl) thì bỏ qua.
// Dùng: node scripts/photos/import-approved.mjs <anh-duyet.json> <thư mục ảnh gốc>, rồi npm run build:photos
import sharp from 'sharp';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const [approvedFile, from] = process.argv.slice(2);
if (!from) throw new Error('Dùng: import-approved.mjs <anh-duyet.json> <thư mục ảnh gốc>');
const approved = JSON.parse(readFileSync(approvedFile, 'utf8'));
const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
const places = read('src/data/places.json');
const guide = read('src/content/guide.json');
const LIST = 'scripts/photos/photos-credits.json';
const credits = read(LIST);

/** Ảnh phải ghi thêm khi đã sửa (CC BY yêu cầu nói rõ). */
const CHANGED = { 'ho-ea-kao-1.jpg': ', đã cắt' };

const convert = (file, dest) =>
  sharp(path.join(from, file)).rotate().resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 74 }).toFile(`public/${dest}`);
const entry = (photo, src) => ({
  src,
  credit: photo.author + (CHANGED[photo.file] ?? ''),
  license: photo.license,
  sourceUrl: photo.sourceUrl,
  alt: photo.alt,
});

const firsts = new Map();
for (const photo of approved.photos) {
  const targets = photo.placeIds.map((id) => places.find((p) => p.id === id));
  if (targets.every((p) => p.photos.some((x) => x.sourceUrl === photo.sourceUrl))) continue;
  const owner = targets[0];
  let n = owner.photos.length + 1;
  while (existsSync(`public/photos/${owner.id}-${n}.webp`)) n++;
  const src = `photos/${owner.id}-${n}.webp`;
  await convert(photo.file, src);
  const made = { ...entry(photo, src), ...(photo.illustrative && { illustrative: true }) };
  credits[`${owner.id}-${n}`] = made;
  for (const place of targets) {
    if (photo.first) firsts.set(place, [...(firsts.get(place) ?? []), made]);
    else place.photos.push(made);
  }
}
for (const [place, added] of firsts) place.photos.unshift(...added);

/** Ảnh Cẩm nang: ảnh bún đỏ đã có sẵn (cùng nguồn) thì thôi. */
const GUIDE_NAMES = { 'ga-nuong-linh-1.jpg': 'topic-com-lam', 'soul-roastery-1.jpg': 'topic-hai-phin' };
for (const photo of approved.guide) {
  const section = guide.sections.find((s) => s.id === photo.sectionId);
  const list = section ? (section.photos ??= []) : (guide.culturePhotos[photo.sectionId] ??= []);
  if (list.some((x) => x.sourceUrl === photo.sourceUrl) || !GUIDE_NAMES[photo.file]) continue;
  const src = `photos/${GUIDE_NAMES[photo.file]}.webp`;
  await convert(photo.file, src);
  list.push(entry(photo, src));
  credits[GUIDE_NAMES[photo.file]] = entry(photo, src);
}

writeFileSync('src/data/places.json', JSON.stringify(places, null, 2) + '\n');
writeFileSync('src/content/guide.json', JSON.stringify(guide, null, 2) + '\n');
writeFileSync(LIST, JSON.stringify(credits, null, 2));
