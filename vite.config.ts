/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { precacheList, swSource } from './scripts/precache.ts';

const PRECACHE_LIMIT = 3 * 1024 * 1024;

/** Sau khi build xong: ghi sw.js kèm danh sách file cần giữ và tên bản (băm nội dung cả bản build). */
function serviceWorker(): Plugin {
  let out = '';
  return {
    name: 'daklak-sw',
    apply: 'build',
    configResolved(config) {
      out = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      if (!existsSync(path.join(out, 'index.html'))) return;
      const target = path.join(out, 'sw.js');
      if (process.env.SW_OFF) {
        copyFileSync('src/offline/sw-off.js', target);
        return;
      }
      const read = (file: string) => readFileSync(path.join(out, file));
      const all = readdirSync(out, { recursive: true, encoding: 'utf8' })
        .map((f) => f.replaceAll('\\', '/'))
        .filter((f) => f !== 'sw.js' && statSync(path.join(out, f)).isFile())
        .sort();
      const template = readFileSync('src/offline/sw.js', 'utf8');
      const hash = createHash('sha256').update(template);
      for (const file of all) hash.update(file).update(read(file));
      const files = precacheList(all);
      const entry = /<script type="module"[^>]*src="\.\/([^"]+)"/.exec(read('index.html').toString())![1];
      const size = files.reduce((n, f) => n + statSync(path.join(out, f === './' ? 'index.html' : f)).size, 0);
      if (size > PRECACHE_LIMIT) this.error(`Precache ${(size / 1024).toFixed(0)} KB, quá 3 MB.`);
      writeFileSync(target, swSource(template, { build: hash.digest('hex').slice(0, 12), entry, files }));
      console.log(`sw.js: giữ sẵn ${files.length} file, ${(size / 1024).toFixed(0)} KB`);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), serviceWorker()],
  test: {
    // Mặc định node cho nhanh; file cần DOM ghi `// @vitest-environment jsdom` ở dòng đầu.
    environment: 'node',
    // Nhiều worker hơn thì máy 8 luồng khởi động không kịp và vitest báo lỗi quá giờ.
    maxWorkers: 4,
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
  },
});
