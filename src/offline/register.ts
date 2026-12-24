/** Đăng ký service worker và theo dõi bản mới. Đổi bản giữa chuyến xem chỉ khi người dùng bấm. */

/** `apply`: chuyển sang bản mới rồi tải lại trang. */
export type FoundUpdate = (apply: () => void) => void;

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
      // Tab khác đã đổi rồi thì chỉ cần tải lại.
      if (worker.state === 'activated') return reload();
      container.addEventListener('controllerchange', reload, { once: true });
      worker.postMessage({ type: 'SKIP_WAITING' });
    });
  };
  if (registration.waiting) void check(registration.waiting);
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed') void check(worker);
    });
  });
}

/** Chỉ ở bản build, chỉ khi trình duyệt hỗ trợ, và sau khi trang tải xong. */
export function startServiceWorker(onUpdate: FoundUpdate) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const register = () => {
    const entry = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src ?? '';
    // Đường dẫn tương đối: phạm vi là đúng thư mục của trang, không phải cả origin.
    navigator.serviceWorker.register('sw.js').then(
      (registration) => watchUpdates(registration, entry, onUpdate),
      (error) => console.warn('Không cài được bản dùng khi mất mạng:', error),
    );
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
