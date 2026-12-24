// Worker để TẮT: thay sw.js (SW_OFF=1 npm run build). Gỡ đăng ký, xoá cache của trang này, không đụng gì khác.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith('daklak-map:')).map((n) => caches.delete(n)));
      await self.registration.unregister();
    })(),
  );
});
