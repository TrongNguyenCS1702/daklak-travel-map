// Chạy đúng file worker được phát hành, trong một "self" giả.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const SCOPE = 'https://ex.test/daklak-travel-map/';
const at = (path: string) => new URL(path, SCOPE).href;
const PHOTOS = Array.from({ length: 9 }, (_, i) => `photos/small/anh${i}-480.webp`);
const CONFIG = {
  build: 'b2',
  entry: 'assets/index-new.js',
  files: ['./', 'assets/index-new.js', 'favicon.svg', 'photos/small/ho-lak-2-480.webp', ...PHOTOS],
};
const urlOf = (r: Request | string) => (typeof r === 'string' ? new URL(r, SCOPE).href : r.url);

function fakeCaches() {
  const stores = new Map<string, Map<string, Response>>();
  /** Bộ nhớ hỏng hay bị chặn (`open`), hoặc đầy (`put`). */
  const broken = { open: false, put: false };
  const open = async (name: string) => {
    if (broken.open) throw new Error('SecurityError');
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      match: async (r: Request | string) => store.get(urlOf(r))?.clone(),
      put: async (r: Request | string, res: Response) => {
        if (broken.put) throw new Error('QuotaExceededError');
        store.delete(urlOf(r));
        store.set(urlOf(r), res);
      },
      delete: async (r: Request | string) => store.delete(urlOf(r)),
      keys: async () => [...store.keys()].map((u) => new Request(u)),
    };
  };
  return { stores, broken, api: { open, keys: async () => [...stores.keys()], delete: async (n: string) => stores.delete(n) } };
}

/** Mạng giả: mặc định mọi file đều có. `down` là mất mạng. */
function load(file = 'src/offline/sw.js', config: object | undefined = CONFIG) {
  const net = {
    down: false,
    hang: false,
    pages: new Map<string, string>(),
    status: new Map<string, number>(),
    asked: [] as { url: string; cache: string }[],
    now: 0,
    most: 0,
  };
  const fetch = vi.fn(async (input: Request | string, init?: RequestInit) => {
    const request = typeof input === 'string' ? new Request(new URL(input, SCOPE)) : input;
    net.asked.push({ url: request.url, cache: init?.cache ?? request.cache });
    if (request.url.includes('/photos/')) {
      net.most = Math.max(net.most, ++net.now);
      await Promise.resolve();
      net.now--;
    }
    if (net.hang) return new Promise<Response>(() => {});
    if (net.down) throw new TypeError('offline');
    const body = net.pages.get(request.url) ?? (request.url === SCOPE ? `<script src="./${CONFIG.entry}">` : `mạng:${request.url}`);
    return new Response(body, { status: net.status.get(request.url) ?? 200 });
  });
  const handlers: Record<string, (e: any) => void> = {};
  const { stores, broken, api } = fakeCaches();
  const self = {
    navigator: { connection: { saveData: false } },
    __CONFIG: config,
    registration: { scope: SCOPE, unregister: vi.fn(async () => true) },
    location: new URL('sw.js', SCOPE),
    clients: { claim: vi.fn(async () => {}) },
    skipWaiting: vi.fn(async () => {}),
    addEventListener: (type: string, fn: (e: any) => void) => (handlers[type] = fn),
  };
  class Req extends Request {
    constructor(input: string | Request, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, SCOPE) : input, init);
    }
  }
  vm.runInNewContext(readFileSync(file, 'utf8'), {
    self, caches: api, fetch, URL, Request: Req, Response, Promise, setTimeout, clearTimeout,
  });
  const fire = async (type: string, extra: object = {}) => {
    const waits: Promise<unknown>[] = [];
    handlers[type]?.({ waitUntil: (p: Promise<unknown>) => waits.push(p), ...extra });
    await Promise.all(waits);
  };
  /** Trả về response nếu worker nhận yêu cầu, undefined nếu để trình duyệt tự lo. */
  const get = async (url: string, init: { mode?: string; method?: string } = {}) => {
    const request = new Request(url, { method: init.method });
    if (init.mode) Object.defineProperty(request, 'mode', { value: init.mode });
    let answer: Promise<Response> | undefined;
    const waits: Promise<unknown>[] = [];
    handlers.fetch?.({ request, respondWith: (p: Promise<Response>) => (answer = p), waitUntil: (p: Promise<unknown>) => waits.push(p) });
    const response = await answer;
    await Promise.all(waits);
    return response;
  };
  return { self, net, stores, broken, api, fire, get, fetch };
}
const text = async (r: Promise<Response | undefined>) => (await r)?.text();

const keys = (sw: ReturnType<typeof load>, name: string) => [...(sw.stores.get(name)?.keys() ?? [])];

describe('install', () => {
  it('saves every listed file: the page past the browser cache, built files from it, the rest revalidated', async () => {
    const sw = load();
    await sw.fire('install');
    expect(keys(sw, 'daklak-map:b2:shell').sort()).toEqual(CONFIG.files.map(at).sort());
    const mode = (path: string) => sw.net.asked.find((r) => r.url === at(path))!.cache;
    expect(mode('./')).toBe('reload');
    expect(mode('assets/index-new.js')).toBe('default');
    expect(mode('favicon.svg')).toBe('no-cache');
    expect(mode(PHOTOS[0])).toBe('no-cache');
    expect(sw.self.skipWaiting).not.toHaveBeenCalled();
  });

  it('takes the photos a few at a time, after the rest', async () => {
    const sw = load();
    await sw.fire('install');
    expect(sw.net.most).toBeLessThanOrEqual(4);
    const order = sw.net.asked.map((r) => r.url);
    expect(order.indexOf(at('assets/index-new.js'))).toBeLessThan(order.findIndex((u) => u.includes('/photos/')));
  });

  it('leaves the photos out when the user is saving data', async () => {
    const sw = load();
    sw.self.navigator.connection.saveData = true;
    await sw.fire('install');
    expect(keys(sw, 'daklak-map:b2:shell').sort()).toEqual(['./', 'assets/index-new.js', 'favicon.svg'].map(at).sort());
  });

  it('gives up on a missing built file, another build of the page, or no network', async () => {
    const missing = load();
    missing.net.status.set(at('assets/index-new.js'), 404);
    await expect(missing.fire('install')).rejects.toThrow('404');
    const stale = load();
    stale.net.pages.set(SCOPE, '<script src="./assets/index-old.js">');
    await expect(stale.fire('install')).rejects.toThrow();
    const offline = load();
    offline.net.down = true;
    await expect(offline.fire('install')).rejects.toThrow();
  });

  it('installs without a photo that fails to load', async () => {
    const sw = load();
    sw.net.status.set(at(PHOTOS[0]), 404);
    await sw.fire('install');
    expect(keys(sw, 'daklak-map:b2:shell')).toHaveLength(CONFIG.files.length - 1);
  });
});

describe('activate', () => {
  it("deletes this site's older caches, not the one a newer build is filling, the photos or MapLibre", async () => {
    const sw = load();
    const names = ['daklak-map:b1:shell', 'trang-khac', 'daklak-map:photos', 'daklak-map:lib', 'daklak-map:b2:shell', 'daklak-map:b3:shell', 'daklak-bep'];
    for (const name of names) await sw.api.open(name);
    await sw.fire('activate');
    expect([...sw.stores.keys()]).toEqual(names.slice(1));
    expect(sw.self.clients.claim).toHaveBeenCalled();
  });
});

describe('broken or full storage', () => {
  it('still loads built files and photos', async () => {
    for (const fault of ['open', 'put'] as const) {
      const sw = load();
      sw.broken[fault] = true;
      expect(await text(sw.get(at('assets/maplibre-gl-AAAAAAAA.js'))), fault).toContain('maplibre');
      expect(await text(sw.get(at('photos/x-960.webp'))), fault).toContain('x-960');
    }
  });

  it('still opens the site', async () => {
    const sw = load();
    await sw.fire('install');
    sw.broken.open = true;
    expect(await text(sw.get(SCOPE, { mode: 'navigate' }))).toContain(CONFIG.entry);
    expect(await text(sw.get(at('assets/index-new.js')))).toContain('index-new');
  });

  it('stores whole answers only', async () => {
    const sw = load();
    sw.net.status.set(at('assets/maplibre-gl-AAAAAAAA.js'), 206);
    sw.net.status.set(at('photos/x-960.webp'), 206);
    await sw.get(at('assets/maplibre-gl-AAAAAAAA.js'));
    await sw.get(at('photos/x-960.webp'));
    expect([...keys(sw, 'daklak-map:lib'), ...keys(sw, 'daklak-map:photos')]).toEqual([]);
  });
});

describe('fetch', () => {
  it('leaves other origins, other folders of this origin and writes alone', async () => {
    const sw = load();
    for (const url of ['https://tiles.openfreemap.org/styles/liberty', 'https://api.open-meteo.com/v1/forecast', 'https://ex.test/trang-khac/', 'https://ex.test/']) {
      expect(await sw.get(url, { mode: 'navigate' }), url).toBeUndefined();
    }
    expect(await sw.get(at('assets/index-new.js'), { method: 'POST' })).toBeUndefined();
    expect(sw.fetch).not.toHaveBeenCalled();
  });

  it('takes a page from the network first and the saved one without network', async () => {
    const sw = load();
    await sw.fire('install');
    sw.net.pages.set(SCOPE, 'bản mới nhất');
    expect(await text(sw.get(SCOPE, { mode: 'navigate' }))).toBe('bản mới nhất');
    // Không lấy HTML cũ 10 phút trong HTTP cache.
    expect(sw.net.asked.at(-1)!.cache).toBe('no-cache');
    sw.net.down = true;
    for (const url of [SCOPE, at('index.html'), at('?fbclid=1')]) {
      expect(await text(sw.get(url, { mode: 'navigate' })), url).toContain(CONFIG.entry);
    }
  });

  it('does not wait long for a weak signal', async () => {
    vi.useFakeTimers();
    try {
      const sw = load();
      await sw.fire('install');
      sw.net.hang = true;
      const page = text(sw.get(SCOPE, { mode: 'navigate' }));
      await vi.advanceTimersByTimeAsync(3000);
      expect(await page).toContain(CONFIG.entry);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps photos and MapLibre across builds, one MapLibre file of each kind', async () => {
    const sw = load();
    await sw.fire('install');
    for (const hash of ['AAAAAAAA', 'B-b_BBBB']) {
      await sw.get(at(`assets/maplibre-gl-${hash}.js`));
      await sw.get(at(`assets/maplibre-gl-worker-${hash}.mjs`));
      await sw.get(at(`assets/maplibre-gl-${hash}.css`));
    }
    expect(keys(sw, 'daklak-map:lib').map((u) => u.split('/').pop())).toEqual([
      'maplibre-gl-B-b_BBBB.js',
      'maplibre-gl-worker-B-b_BBBB.mjs',
      'maplibre-gl-B-b_BBBB.css',
    ]);
    await sw.get(at('photos/x-960.webp'));
    expect(keys(sw, 'daklak-map:photos')).toEqual([at('photos/x-960.webp')]);
  });

  it('serves built files from the cache, and keeps the ones fetched later', async () => {
    const sw = load();
    await sw.fire('install');
    sw.fetch.mockClear();
    await sw.get(at('assets/index-new.js'));
    expect(sw.fetch).not.toHaveBeenCalled();
    await sw.get(at('assets/maplibre-gl-AAAAAAAA.js'));
    sw.net.down = true;
    expect(await text(sw.get(at('assets/maplibre-gl-AAAAAAAA.js')))).toContain('maplibre');
    expect(sw.fetch).toHaveBeenCalledOnce();
  });

  it('keeps a limited number of photos', async () => {
    const sw = load();
    await sw.fire('install');
    for (let i = 0; i < 45; i++) await sw.get(at(`photos/small/p${i}-960.webp`));
    const kept = [...sw.stores.get('daklak-map:photos')!.keys()];
    expect(kept).toHaveLength(40);
    expect(kept).toContain(at('photos/small/p44-960.webp'));
    expect(kept).not.toContain(at('photos/small/p0-960.webp'));
  });

  it('answers a bigger photo with the saved small one when there is no network', async () => {
    const sw = load();
    await sw.fire('install');
    sw.net.down = true;
    for (const url of ['photos/small/ho-lak-2-960.webp', 'photos/ho-lak-2.webp']) {
      expect(await text(sw.get(at(url))), url).toContain('ho-lak-2-480');
    }
    await expect(sw.get(at('photos/khac.webp'))).rejects.toThrow();
  });
});

describe('messages from the page', () => {
  it('says whether a file belongs to its build, and takes over only when told', async () => {
    const sw = load();
    await sw.fire('install');
    const ask = async (url: string) => {
      const port = { postMessage: vi.fn() };
      await sw.fire('message', { data: { type: 'HAS', url }, ports: [port] });
      return port.postMessage.mock.calls[0][0];
    };
    expect(await ask(at('assets/index-new.js'))).toBe(true);
    expect(await ask(at('assets/index-old.js'))).toBe(false);
    expect(sw.self.skipWaiting).not.toHaveBeenCalled();
    await sw.fire('message', { data: { type: 'SKIP_WAITING' } });
    expect(sw.self.skipWaiting).toHaveBeenCalledOnce();
  });
});

describe('switch-off worker', () => {
  it('takes over, clears its own caches, unregisters and intercepts nothing', async () => {
    const sw = load('src/offline/sw-off.js', undefined);
    for (const name of ['daklak-map:b1:shell', 'trang-khac']) await sw.api.open(name);
    await sw.fire('install');
    await sw.fire('activate');
    expect(sw.self.skipWaiting).toHaveBeenCalled();
    expect([...sw.stores.keys()]).toEqual(['trang-khac']);
    expect(sw.self.registration.unregister).toHaveBeenCalled();
    expect(await sw.get(SCOPE, { mode: 'navigate' })).toBeUndefined();
  });
});
