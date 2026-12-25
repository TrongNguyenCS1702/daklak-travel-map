// Ảnh xem trước khi gửi link: public/og.jpg 1200x630, chữ bằng font của trang, ảnh hồ Lắk có giấy phép mở.
// Ảnh ghép là tác phẩm phái sinh của ảnh CC BY-SA nên cũng phát hành theo CC BY-SA 3.0.
// Dùng: npm run build:og
import sharp from 'sharp';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { inflateSync } from 'node:zlib';

const PHOTO = {
  file: 'public/photos/ho-lak-2.webp',
  credit: 'Doron',
  license: 'CC BY-SA 3.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
  sourceUrl: 'https://commons.wikimedia.org/wiki/File:LakLake.jpg',
};
const W = 1200;
const H = 630;
const LEFT = 640;
const PAD = 56;

const PHUDU = 'node_modules/@fontsource/phudu/files/phudu';
const BVP = 'node_modules/@fontsource/be-vietnam-pro/files/be-vietnam-pro';
/** Fontsource tách tiếng Việt ra file riêng: nạp cả hai file rồi Pango tự ghép chữ. */
const FONTS = { title: [`${PHUDU}-latin-700-normal.woff`, `${PHUDU}-vietnamese-700-normal.woff`, 'Phudu Bold'] };
for (const [key, weight, name] of [['text', 500, 'Be Vietnam Pro Medium'], ['small', 400, 'Be Vietnam Pro']]) {
  FONTS[key] = [`${BVP}-latin-${weight}-normal.woff`, `${BVP}-vietnamese-${weight}-normal.woff`, name];
}

/** Pango trong sharp không đọc được WOFF: giải nén về TrueType (WOFF 1 chỉ là các bảng nén zlib). */
const tmp = mkdtempSync(path.join(tmpdir(), 'og-font-'));
function toTtf(file) {
  const woff = readFileSync(file);
  const count = woff.readUInt16BE(12);
  const head = Buffer.alloc(12 + 16 * count);
  head.writeUInt32BE(woff.readUInt32BE(4), 0);
  head.writeUInt16BE(count, 4);
  const power = 2 ** Math.floor(Math.log2(count));
  head.writeUInt16BE(power * 16, 6);
  head.writeUInt16BE(Math.log2(power), 8);
  head.writeUInt16BE((count - power) * 16, 10);
  const tables = [];
  let offset = head.length;
  for (let i = 0; i < count; i++) {
    const [tag, at, packed, size, sum] = [0, 4, 8, 12, 16].map((n) => woff.readUInt32BE(44 + i * 20 + n));
    const raw = woff.subarray(at, at + packed);
    const table = Buffer.alloc(Math.ceil(size / 4) * 4);
    (packed < size ? inflateSync(raw) : raw).copy(table);
    [tag, sum, offset, size].forEach((v, n) => head.writeUInt32BE(v, 12 + i * 16 + n * 4));
    tables.push(table);
    offset += table.length;
  }
  const out = path.join(tmp, path.basename(file, '.woff') + '.ttf');
  writeFileSync(out, Buffer.concat([head, ...tables]));
  return out;
}

async function words(text, key, size, color, width = LEFT - PAD * 2) {
  const [latin, vietnamese, name] = FONTS[key];
  const files = [toTtf(vietnamese), toTtf(latin)];
  const draw = (fontfile, value) =>
    sharp({ text: { text: `<span foreground="${color}">${value}</span>`, font: `${name} ${size}`, fontfile, width, rgba: true, dpi: 72 } })
      .png()
      .toBuffer();
  await draw(files[0], 'ạ'); // chỉ để đăng ký file chữ tiếng Việt
  return draw(files[1], text);
}

const layers = [
  { input: { create: { width: LEFT, height: H, channels: 3, background: '#4A1A10' } }, left: 0, top: 0 },
  // Sợi chỉ ba ngày.
  ...['#F27F57', '#9AA9FA', '#F0B31E'].map((color, i) => ({
    input: { create: { width: 72, height: 8, channels: 3, background: color } },
    left: PAD + i * 80,
    top: PAD,
  })),
];
let top = PAD + 44;
for (const [text, key, size, color, gap] of [
  ['Đi chơi\nĐắk Lắk', 'title', 108, '#FFFFFF', 36],
  ['Chọn chỗ đi, xếp lịch 2 tới 3 ngày,\nđọc cẩm nang, chuẩn bị đồ.', 'text', 30, '#EBCFC4', 0],
]) {
  const input = await words(text, key, size, color);
  layers.push({ input, left: PAD, top });
  top += (await sharp(input).metadata()).height + gap;
}
const credit = await words(
  `Ảnh hồ Lắk: ${PHOTO.credit} (Wikimedia Commons), đã cắt và ghép chữ.\nẢnh này theo giấy phép ${PHOTO.license}.`,
  'small',
  19,
  '#FFFFFF',
);
layers.push({ input: credit, left: PAD, top: H - 36 - (await sharp(credit).metadata()).height });

const photo = await sharp(PHOTO.file).resize({ width: W - LEFT, height: H, fit: 'cover', position: 'bottom' }).toBuffer();
layers.push({ input: photo, left: LEFT, top: 0 });

const out = await sharp({ create: { width: W, height: H, channels: 3, background: '#4A1A10' } })
  .composite(layers)
  .jpeg({ quality: 82, mozjpeg: true })
  .toBuffer();
writeFileSync('public/og.jpg', out);

const note = `og.jpg: ảnh hồ Lắk của ${PHOTO.credit}, ${PHOTO.license} (${PHOTO.licenseUrl}), đã cắt và ghép chữ.
Nguồn: ${PHOTO.sourceUrl}
Ảnh ghép này cũng phát hành theo ${PHOTO.license}.
`;
writeFileSync('public/og.credit.txt', note);
const list = 'scripts/photos/photos-credits.json';
const credits = JSON.parse(readFileSync(list, 'utf8'));
credits['og.jpg'] = { src: 'og.jpg', credit: PHOTO.credit, license: PHOTO.license, sourceUrl: PHOTO.sourceUrl };
writeFileSync(list, JSON.stringify(credits, null, 2));
console.log(`og.jpg ${(out.length / 1024).toFixed(0)} KB`);
