/** Sau khi build: ghi sw.js kèm danh sách file cần giữ và tên bản (băm nội dung cả bản build). */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { laterPhotos, precacheList, swSource } from './precache.ts';

const PRECACHE_LIMIT = 3 * 1024 * 1024;

/** `switchFile` chứa `{ "off": true }` thì phát hành worker tự gỡ thay cho worker thường. */
export default function serviceWorker({ switchFile = 'src/offline/switch.json' } = {}): Plugin {
  let root = '';
  let out = '';
  return {
    name: 'daklak-sw',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      out = path.resolve(root, config.build.outDir);
    },
    closeBundle() {
      if (!existsSync(path.join(out, 'index.html'))) return;
      const source = (file: string) => path.resolve(root, file);
      const target = path.join(out, 'sw.js');
      if (JSON.parse(readFileSync(source(switchFile), 'utf8')).off) {
        copyFileSync(source('src/offline/sw-off.js'), target);
        console.log('sw.js: ĐANG TẮT (src/offline/switch.json), phát hành worker tự gỡ');
        return;
      }
      const read = (file: string) => readFileSync(path.join(out, file));
      const all = readdirSync(out, { recursive: true, encoding: 'utf8' })
        .map((f) => f.replaceAll('\\', '/'))
        .filter((f) => f !== 'sw.js' && statSync(path.join(out, f)).isFile())
        .sort();
      const template = readFileSync(source('src/offline/sw.js'), 'utf8');
      const hash = createHash('sha256').update(template);
      for (const file of all) hash.update(file).update(read(file));
      const data = (file: string) => JSON.parse(readFileSync(source(file), 'utf8'));
      const skip = laterPhotos(data('src/data/places.json'), data('src/data/placeDetails.json'), data('src/content/guide.json'));
      const files = precacheList(all, skip);
      const entry = /<script type="module"[^>]*src="\.\/([^"]+)"/.exec(read('index.html').toString())![1];
      const size = files.reduce((n, f) => n + statSync(path.join(out, f === './' ? 'index.html' : f)).size, 0);
      if (size > PRECACHE_LIMIT) this.error(`Precache ${(size / 1024).toFixed(0)} KB, quá 3 MB.`);
      writeFileSync(target, swSource(template, { build: hash.digest('hex').slice(0, 12), entry, files }));
      console.log(`sw.js: giữ sẵn ${files.length} file, ${(size / 1024).toFixed(0)} KB`);
    },
  };
}
