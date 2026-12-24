/*
 * Service worker của riêng thư mục trang này (cùng origin còn trang khác của chủ dự án).
 * Lúc build, vite.config.ts chèn `self.__CONFIG` (tên bản, file cần giữ) lên đầu rồi ghi thành sw.js.
 *
 * MUỐN TẮT HẲN: `SW_OFF=1 npm run build` (PowerShell: `$env:SW_OFF=1; npm run build`) rồi deploy. sw.js khi đó là src/offline/sw-off.js: nó tự gỡ
 * đăng ký và xoá cache của trang này. Đừng chỉ xoá sw.js: máy đã cài sẽ vẫn giữ worker cũ.
 */
const { build, entry, files } = self.__CONFIG;
const PREFIX = 'daklak-map:';
const SHELL = `${PREFIX}${build}:shell`;
const ASSETS = `${PREFIX}${build}:assets`;
const PHOTOS = `${PREFIX}${build}:photos`;
const MAX_PHOTOS = 40;
/** Sóng yếu: quá chừng này thì mở bản đã lưu, không bắt chờ. */
const WAIT_MS = 3000;

const scope = self.registration.scope;
const abs = (path) => new URL(path, scope).href;
const saved = async (name, url) => (await caches.open(name)).match(url, { ignoreVary: true });

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      await Promise.all(
        files.map(async (file) => {
          // `reload`: bản HTTP cache cũ lọt vào đây là thành trang nửa cũ nửa mới.
          const response = await fetch(new Request(abs(file), { cache: 'reload' }));
          if (!response.ok) throw new Error(`${file}: ${response.status}`);
          // CDN còn trả trang của bản trước: bỏ, lần mở sau cài lại.
          if (file === './' && !(await response.clone().text()).includes(entry)) throw new Error('index.html khác bản');
          await cache.put(abs(file), response);
        }),
      );
    })(),
  );
  // Không skipWaiting: giữa chuyến xem thì trang đang mở vẫn dùng đúng bản của nó.
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const mine = [SHELL, ASSETS, PHOTOS];
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith(PREFIX) && !mine.includes(n)).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
  // Trang hỏi: file chính của tôi có thuộc bản này không?
  if (event.data?.type === 'HAS') event.ports[0].postMessage(files.some((f) => abs(f) === event.data.url));
});

/** Trang: mạng trước để luôn thấy bản mới nhất, mất mạng hay quá chậm thì bản đã lưu. */
async function page(request, path) {
  const fallback = await saved(SHELL, path === '' || path === 'index.html' ? abs('./') : request.url);
  if (!fallback) return fetch(request);
  const network = fetch(request).then((response) => {
    if (response.status >= 500) throw new Error(`${response.status}`);
    return response;
  });
  const late = new Promise((resolve) => setTimeout(() => resolve(fallback), WAIT_MS));
  return Promise.race([network, late]).catch(() => fallback);
}

/** File đã băm tên (và favicon): có sẵn thì dùng, chưa có thì tải rồi giữ. */
async function asset(request) {
  const hit = (await saved(SHELL, request.url)) ?? (await saved(ASSETS, request.url));
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await (await caches.open(ASSETS)).put(request.url, response.clone());
  return response;
}

async function keepPhoto(url, response) {
  const cache = await caches.open(PHOTOS);
  await cache.put(url, response);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_PHOTOS)).map((k) => cache.delete(k)));
}

async function photo(event, path) {
  const { request } = event;
  const hit = (await saved(SHELL, request.url)) ?? (await saved(PHOTOS, request.url));
  if (hit) return hit;
  try {
    const response = await fetch(request);
    if (response.ok) event.waitUntil(keepPhoto(request.url, response.clone()));
    return response;
  } catch (error) {
    // Mất mạng: máy chỉ giữ sẵn cỡ 480, đưa cỡ đó thay cho cỡ 960 hay ảnh gốc.
    const small = await saved(SHELL, abs(path.replace(/^photos\/(?:small\/)?(.*?)(?:-960)?\.webp$/, 'photos/small/$1-480.webp')));
    if (small) return small;
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Chỉ GET trong đúng thư mục này. Thời tiết, tile, font ngoài, OSRM: trình duyệt tự lo.
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const path = request.url.slice(scope.length).split(/[?#]/)[0];
  if (request.mode === 'navigate') event.respondWith(page(request, path));
  else if (path.startsWith('photos/')) event.respondWith(photo(event, path));
  else if (path.startsWith('assets/') || files.includes(path)) event.respondWith(asset(request));
});
