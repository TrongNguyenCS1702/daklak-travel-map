// Worker để TẮT: thay sw.js khi src/offline/switch.json có "off": true. Gỡ đăng ký, xoá cache của trang này, không đụng gì khác.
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
