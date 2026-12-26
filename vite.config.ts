/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import serviceWorker from './scripts/sw-plugin.ts';
import videoFlags from './scripts/video-flag-plugin.ts';

export default defineConfig({
  base: './',
  plugins: [react(), videoFlags(), serviceWorker()],
  test: {
    // Mặc định node cho nhanh; file cần DOM ghi `// @vitest-environment jsdom` ở dòng đầu.
    environment: 'node',
    // Nhiều worker hơn thì máy 8 luồng khởi động không kịp và vitest báo lỗi quá giờ.
    maxWorkers: 4,
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
  },
});
