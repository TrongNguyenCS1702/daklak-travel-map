/** Đăng ký service worker và theo dõi bản mới. Đổi bản giữa chuyến xem chỉ khi người dùng bấm. */
import config from './switch.json';

/** `apply`: chuyển sang bản mới rồi tải lại trang. */
export type FoundUpdate = (apply: () => void) => void;

/** Ảnh đầu màn chậm quá thì cũng không đợi thêm. */
const QUIET_LIMIT_MS = 4000;

const holds = (worker: ServiceWorker, url: string) =>
  new Promise<boolean>((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (e) => {
      channel.port1.close();
      resolve(e.data === true);
    };
    worker.postMessage({ type: 'HAS', url }, [channel.port2]);
  });

export function watchUpdates(
  registration: ServiceWorkerRegistration,
  entry: string,
  onUpdate: FoundUpdate,
  container: EventTarget = navigator.serviceWorker,
  reload: () => void = () => window.location.reload(),
) {
  const check = async (worker: ServiceWorker) => {
    // Lần cài đầu: chưa có bản nào để thay.
    if (!registration.active) return;
    // Trang vừa tải đã là bản mới (mạng trước): đổi worker luôn, không có gì để lẫn.
    if (await holds(worker, entry)) return worker.postMessage({ type: 'SKIP_WAITING' });
    onUpdate(() => {
      // Không còn chờ nữa (tab khác đã đổi, hay có bản mới hơn thay nó): chỉ cần tải lại.
      if (worker.state !== 'installed') return reload();
      container.addEventListener('controllerchange', reload, { once: true });
      worker.postMessage({ type: 'SKIP_WAITING' });
    });
  };
  const followed = new Set<ServiceWorker>();
  const follow = (worker: ServiceWorker | null) => {
    if (!worker || followed.has(worker)) return;
    followed.add(worker);
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed') void check(worker);
    });
  };
  if (registration.waiting) void check(registration.waiting);
  // Có thể đã đang cài từ trước khi `register()` trả lời: updatefound của nó đã qua.
  follow(registration.installing);
  registration.addEventListener('updatefound', () => follow(registration.installing));
}

/** `off` (switch.json): không đăng ký nữa, chỉ giục worker cũ lấy bản tự gỡ. */
export function connect(container: ServiceWorkerContainer, off: boolean, entry: string, onUpdate: FoundUpdate) {
  if (off) {
    return container.getRegistration().then(
      (registration) => registration?.update(),
      () => {},
    );
  }
  // Đường dẫn tương đối: phạm vi là đúng thư mục của trang, không phải cả origin.
  return container.register('sw.js').then(
    (registration) => watchUpdates(registration, entry, onUpdate, container),
    (error) => console.warn('Không cài được bản dùng khi mất mạng:', error),
  );
}

const firstPhotos = () => [...document.querySelectorAll<HTMLImageElement>('img[loading="eager"]')];

/** Chạy `run` khi ảnh đầu màn đã xong (hoặc sau 4 giây) và máy rảnh: đừng tranh băng thông với chúng. */
export function whenQuiet(run: () => void, images: () => { complete: boolean }[] = firstPhotos) {
  const started = Date.now();
  const look = () => {
    const list = images();
    const settled = list.length > 0 && list.every((i) => i.complete);
    if (!settled && Date.now() - started < QUIET_LIMIT_MS) return void setTimeout(look, 250);
    if (globalThis.requestIdleCallback) globalThis.requestIdleCallback(run, { timeout: 1000 });
    else run();
  };
  setTimeout(look, 250);
}

/** Chỉ ở bản build, chỉ khi trình duyệt hỗ trợ, và sau khi trang tải xong. */
export function startServiceWorker(onUpdate: FoundUpdate) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const start = () =>
    whenQuiet(() => {
      const entry = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src ?? '';
      void connect(navigator.serviceWorker, config.off, entry, onUpdate);
    });
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
