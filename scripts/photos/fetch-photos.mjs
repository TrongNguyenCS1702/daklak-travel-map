// Tải ảnh Wikimedia Commons (giấy phép mở), đổi sang WebP <= 1200px, ghi credit ra photos-credits.json.
// Dùng: node scripts/photos/fetch-photos.mjs
import sharp from 'sharp';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { keepDerived } from './credits.mjs';

const UA = { 'User-Agent': 'daklak-travel-map/1.0 (static travel map)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (h) => (h || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** id địa điểm -> tên file trên Commons */
export const PHOTOS = {
  'yok-don-voi': 'Yokdon8.JPG',
  'cau-treo-buon-don': 'Bandon03.JPG',
  'mo-vua-voi': 'Mộ Ama Kông.jpg',
  'ho-lak': 'Lak Lake.jpg',
  'buon-jun': 'Buonjuin.jpg',
  'dray-nur': 'Dray Nur Waterfall (49483244536).jpg',
  'ako-dhong': 'Buon ako dhong.JPG',
  'biet-dien-bao-dai-ho-lak': 'Holak01.JPG',
  'bao-tang-dak-lak': 'Bao tang Dak Lak 8.JPG',
  'chua-sac-tu': 'Khaidoan.jpg',
  'nha-day-buon-ma-thuot': 'Buôn Ma Thuột - buildings at Exile House former prison Apr 2024 02.jpg',
  'lang-ca-phe-trung-nguyen': 'Langcaphetrungnguyen.JPG',
  'gia-long': 'Thacgialong01.JPG',
};

mkdirSync('public/photos', { recursive: true });
const out = {};
for (const [id, file] of Object.entries(PHOTOS)) {
  const api =
    'https://commons.wikimedia.org/w/api.php?' +
    new URLSearchParams({ action: 'query', titles: 'File:' + file, prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '1200', format: 'json' });
  const j = await (await fetch(api, { headers: UA })).json();
  const info = Object.values(j.query.pages)[0].imageinfo?.[0];
  if (!info) { console.log('KHÔNG THẤY', id, file); continue; }
  const m = info.extmetadata;
  let buf;
  for (let t = 0; t < 4; t++) {
    const r = await fetch(info.thumburl || info.url, { headers: UA });
    if (r.ok) { buf = Buffer.from(await r.arrayBuffer()); break; }
    await sleep(8000);
  }
  if (!buf) { console.log('LỖI TẢI', id); continue; }
  const dest = `public/photos/${id}-1.webp`;
  await sharp(buf).rotate().resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 74 }).toFile(dest);
  out[id] = {
    src: `photos/${id}-1.webp`,
    credit: strip(m.Artist?.value) || 'Wikimedia Commons',
    license: strip(m.LicenseShortName?.value),
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:' + file.replace(/ /g, '_'),
  };
  console.log(id, out[id].credit, '|', out[id].license);
  await sleep(4000);
}
const LIST = 'scripts/photos/photos-credits.json';
const old = existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : {};
writeFileSync(LIST, JSON.stringify(keepDerived(old, out), null, 2));
