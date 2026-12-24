/*
 * Service worker của riêng thư mục trang này (cùng origin còn trang khác của chủ dự án).
 * Lúc build, scripts/sw-plugin.ts chèn `self.__CONFIG` (tên bản, file cần giữ) lên đầu rồi ghi thành sw.js.
 *
 * MUỐN TẮT HẲN: đổi `"off"` trong src/offline/switch.json thành true, commit và đẩy lên như mọi thay
 * đổi khác. Bản build đó phát hành sw-off.js (tự gỡ đăng ký, xoá cache của trang này) và trang thôi đăng
 * ký; máy đã cài sẽ tự lấy file đó ở lần mở sau. Đừng chỉ xoá sw.js: máy đã cài vẫn giữ worker cũ.
 */
const { build, entry, files } = self.__CONFIG;
const PREFIX = 'daklak-map:';
/** Đủ bốn khu của một bản build. */
const SHELL = `${PREFIX}${build}:shell`;
/** Không theo bản build, deploy mới không bắt tải lại: ảnh và MapLibre (tên đã băm). */
const PHOTOS = `${PREFIX}photos`;
const LIBS = `${PREFIX}lib`;
const MAX_PHOTOS = 40;
const BATCH = 4;
/** Sóng yếu: quá chừng này thì mở bản đã lưu, không bắt chờ. */
const WAIT_MS = 3000;

const scope = self.registration.scope;
const abs = (path) => new URL(path, scope).href;

/** Bộ nhớ hỏng hay bị chặn thì coi như chưa có: trang vẫn phải mở được bằng mạng. */
async function saved(name, url) {
  try {
    return await (await caches.open(name)).match(url, { ignoreVary: true });
  } catch {
    return undefined;
  }
}

/** Cất một bản sao sau khi đã trả lời; đầy bộ nhớ hay lỗi thì thôi, không làm hỏng yêu cầu. */
function store(event, name, url, response, tidy) {
  if (response.status !== 200) return;
  const copy = response.clone();
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      await cache.put(url, copy);
      await tidy(cache, url);
    })().catch(() => {}),
  );
}

async function capPhotos(cache) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_PHOTOS)).map((k) => cache.delete(k)));
}

/** Bỏ bản cũ cùng tên, chỉ khác mã băm: `maplibre-gl-<8 ký tự>.js`. */
async function dropOlder(cache, url) {
  const name = (u) => u.replace(/-[\w-]{8}(\.\w+)$/, '$1');
  const old = (await cache.keys()).filter((k) => k.url !== url && name(k.url) === name(url));
  await Promise.all(old.map((k) => cache.delete(k)));
}

async function download(cache, file) {
  // Trang: phải mới tinh, không thì thành nửa cũ nửa mới. File đã băm tên: bản trong HTTP cache đúng
  // là nó, khỏi tải lại. Còn lại (ảnh, favicon): hỏi server xem có đổi không.
  const mode = file === './' ? 'reload' : file.startsWith('assets/') ? 'default' : 'no-cache';
  const response = await fetch(new Request(abs(file), { cache: mode }));
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  // CDN còn trả trang của bản trước: bỏ, lần mở sau cài lại.
  if (file === './' && !(await response.clone().text()).includes(entry)) throw new Error('index.html khác bản');
  await cache.put(abs(file), response);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      const isPhoto = (file) => file.startsWith('photos/');
      await Promise.all(files.filter((f) => !isPhoto(f)).map((f) => download(cache, f)));
      if (self.navigator.connection?.saveData) return;
      // Ảnh là phần thêm: vài cái một, hỏng cái nào bỏ cái đó.
      const photos = files.filter(isPhoto);
      for (let i = 0; i < photos.length; i += BATCH) {
        await Promise.all(photos.slice(i, i + BATCH).map((f) => download(cache, f).catch(() => {})));
      }
    })(),
  );
  // Không skipWaiting: giữa chuyến xem thì trang đang mở vẫn dùng đúng bản của nó.
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // `keys()` theo thứ tự tạo: cache đứng sau của mình là của bản mới hơn đang cài, để yên.
      const names = await caches.keys();
      const older = names.slice(0, Math.max(0, names.indexOf(SHELL)));
      const gone = older.filter((n) => n.startsWith(PREFIX) && n !== PHOTOS && n !== LIBS);
      await Promise.all(gone.map((n) => caches.delete(n)));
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
  // `no-cache`: GitHub Pages cho giữ HTML 10 phút, phải hỏi lại server.
  const network = fetch(request, { cache: 'no-cache' }).then((response) => {
    if (response.status >= 500) throw new Error(`${response.status}`);
    return response;
  });
  const late = new Promise((resolve) => setTimeout(() => resolve(fallback), WAIT_MS));
  return Promise.race([network, late]).catch(() => fallback);
}

/** File đã băm tên (và favicon): có sẵn thì dùng, chưa có thì tải rồi giữ. */
async function asset(event) {
  const { url } = event.request;
  const hit = (await saved(SHELL, url)) ?? (await saved(LIBS, url));
  if (hit) return hit;
  const response = await fetch(event.request);
  store(event, LIBS, url, response, dropOlder);
  return response;
}

async function photo(event, path) {
  const { url } = event.request;
  const hit = (await saved(SHELL, url)) ?? (await saved(PHOTOS, url));
  if (hit) return hit;
  try {
    const response = await fetch(event.request);
    store(event, PHOTOS, url, response, capPhotos);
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
  else if (path.startsWith('assets/') || files.includes(path)) event.respondWith(asset(event));
});
