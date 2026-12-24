// Chạy đúng file worker được phát hành, trong một "self" giả.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const SCOPE = 'https://ex.test/daklak-travel-map/';
const at = (path: string) => new URL(path, SCOPE).href;
const CONFIG = {
  build: 'b2',
  entry: 'assets/index-new.js',
  files: ['./', 'assets/index-new.js', 'favicon.svg', 'photos/small/ho-lak-2-480.webp'],
};
const urlOf = (r: Request | string) => (typeof r === 'string' ? new URL(r, SCOPE).href : r.url);

function fakeCaches() {
  const stores = new Map<string, Map<string, Response>>();
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      match: async (r: Request | string) => store.get(urlOf(r))?.clone(),
      put: async (r: Request | string, res: Response) => {
        store.delete(urlOf(r));
        store.set(urlOf(r), res);
      },
      delete: async (r: Request | string) => store.delete(urlOf(r)),
      keys: async () => [...store.keys()].map((u) => new Request(u)),
    };
  };
  return { stores, api: { open, keys: async () => [...stores.keys()], delete: async (n: string) => stores.delete(n) } };
}

/** Mạng giả: mặc định mọi file đều có. `down` là mất mạng. */
function load(file = 'src/offline/sw.js', config: object | undefined = CONFIG) {
  const net = { down: false, hang: false, pages: new Map<string, string>(), asked: [] as Request[] };
  const fetch = vi.fn(async (input: Request | string) => {
    const request = typeof input === 'string' ? new Request(new URL(input, SCOPE)) : input;
    net.asked.push(request);
    if (net.hang) return new Promise<Response>(() => {});
    if (net.down) throw new TypeError('offline');
    const body = net.pages.get(request.url) ?? (request.url === SCOPE ? `<script src="./${CONFIG.entry}">` : `mạng:${request.url}`);
    return new Response(body);
  });
  const handlers: Record<string, (e: any) => void> = {};
  const { stores, api } = fakeCaches();
  const self = {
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
  return { self, net, stores, api, fire, get, fetch };
}
const text = async (r: Promise<Response | undefined>) => (await r)?.text();

describe('install', () => {
  it('saves every listed file, asking past the browser cache', async () => {
    const sw = load();
    await sw.fire('install');
    expect([...sw.stores.get('daklak-map:b2:shell')!.keys()].sort()).toEqual(CONFIG.files.map(at).sort());
    expect(sw.net.asked.every((r) => r.cache === 'reload')).toBe(true);
    expect(sw.self.skipWaiting).not.toHaveBeenCalled();
  });

  it('gives up when the page on the server is from another build, or a file is missing', async () => {
    const stale = load();
    stale.net.pages.set(SCOPE, '<script src="./assets/index-old.js">');
    await expect(stale.fire('install')).rejects.toThrow();
    const offline = load();
    offline.net.down = true;
    await expect(offline.fire('install')).rejects.toThrow();
  });
});

describe('activate', () => {
  it("deletes this site's old caches only", async () => {
    const sw = load();
    for (const name of ['daklak-map:b1:shell', 'daklak-map:b1:photos', 'daklak-map:b2:shell', 'trang-khac', 'daklak-bep']) await sw.api.open(name);
    await sw.fire('activate');
    expect([...sw.stores.keys()]).toEqual(['daklak-map:b2:shell', 'trang-khac', 'daklak-bep']);
    expect(sw.self.clients.claim).toHaveBeenCalled();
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

  it('serves built files from the cache, and keeps the ones fetched later', async () => {
    const sw = load();
    await sw.fire('install');
    sw.fetch.mockClear();
    await sw.get(at('assets/index-new.js'));
    expect(sw.fetch).not.toHaveBeenCalled();
    await sw.get(at('assets/maplibre-gl-x.js'));
    sw.net.down = true;
    expect(await text(sw.get(at('assets/maplibre-gl-x.js')))).toContain('maplibre');
    expect(sw.fetch).toHaveBeenCalledOnce();
  });

  it('keeps a limited number of photos', async () => {
    const sw = load();
    await sw.fire('install');
    for (let i = 0; i < 45; i++) await sw.get(at(`photos/small/p${i}-960.webp`));
    const kept = [...sw.stores.get('daklak-map:b2:photos')!.keys()];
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
