import { readFileSync, statSync } from 'node:fs';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

const html = readFileSync('index.html', 'utf8');
const SITE = 'https://trongnguyencs1702.github.io/daklak-travel-map/';
const meta = (key: string) => new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`).exec(html)?.[1];

describe('link preview', () => {
  it('has Open Graph and Twitter tags with absolute addresses', () => {
    expect(meta('og:type')).toBe('website');
    expect(meta('og:url')).toBe(SITE);
    expect(meta('og:locale')).toBe('vi_VN');
    expect(meta('og:image')).toBe(`${SITE}og.jpg`);
    expect(meta('og:image:width')).toBe('1200');
    expect(meta('og:image:height')).toBe('630');
    expect(meta('og:image:alt')).toContain('CC BY-SA');
    expect(meta('twitter:card')).toBe('summary_large_image');
    expect(meta('twitter:image')).toBe(`${SITE}og.jpg`);
  });

  it('says what a traveller can do here, in the same words everywhere', () => {
    const text = meta('description')!;
    for (const word of ['chỗ chơi', 'lịch', 'cẩm nang', 'chuẩn bị']) expect(text.toLowerCase()).toContain(word);
    expect(text).not.toContain('3D');
    expect(meta('og:description')).toBe(text);
    expect(meta('twitter:description')).toBe(text);
    expect(meta('og:title')).toBeTruthy();
    expect(meta('twitter:title')).toBe(meta('og:title'));
  });

  it('has a 1200x630 preview under 200 KB, with its credit written down', async () => {
    const info = await sharp('public/og.jpg').metadata();
    expect([info.format, info.width, info.height]).toEqual(['jpeg', 1200, 630]);
    expect(statSync('public/og.jpg').size).toBeLessThan(200_000);
    const credit = JSON.parse(readFileSync('scripts/photos/photos-credits.json', 'utf8'))['og.jpg'];
    expect(credit.license).toBe('CC BY-SA 3.0');
    expect(readFileSync('public/og.credit.txt', 'utf8')).toContain(credit.credit);
  });

  it('preloads the body font the first screen uses, latin and Vietnamese', () => {
    const fonts = [...html.matchAll(/<link rel="preload" as="font" type="font\/woff2" crossorigin href="([^"]+)"/g)];
    expect(fonts.map(([, href]) => href.replace(/.*-pro-/, ''))).toEqual(['latin-400-normal.woff2', 'vietnamese-400-normal.woff2']);
    for (const [, href] of fonts) expect(statSync(`.${href}`).size).toBeGreaterThan(0);
  });
});
