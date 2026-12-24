import { afterEach, describe, expect, it, vi } from 'vitest';
import { connect, watchUpdates, whenQuiet } from './register';

/** Worker giả: trả lời HAS theo `has`, ghi lại các tin khác. */
function worker(has: boolean) {
  const told: string[] = [];
  return Object.assign(new EventTarget(), {
    state: 'installed',
    told,
    postMessage(msg: { type: string }, ports?: MessagePort[]) {
      if (msg.type === 'HAS') ports![0].postMessage(has);
      else told.push(msg.type);
    },
  });
}
const registration = (over: object) => Object.assign(new EventTarget(), { active: {}, waiting: null, installing: null, ...over });
const settle = () => new Promise((r) => setTimeout(r, 20));

function run(reg: any) {
  const container = new EventTarget();
  const reload = vi.fn();
  const notice = vi.fn<(apply: () => void) => void>();
  watchUpdates(reg, 'https://ex.test/assets/index-a.js', notice, container as any, reload);
  return { container, reload, notice };
}

describe('updates', () => {
  it('asks before switching an older page, then reloads once the new worker is in charge', async () => {
    const next = worker(false);
    const { container, reload, notice } = run(registration({ waiting: next }));
    await settle();
    expect(notice).toHaveBeenCalledOnce();
    expect(next.told).toEqual([]);
    container.dispatchEvent(new Event('controllerchange'));
    expect(reload).not.toHaveBeenCalled();
    notice.mock.calls[0][0]();
    expect(next.told).toEqual(['SKIP_WAITING']);
    container.dispatchEvent(new Event('controllerchange'));
    expect(reload).toHaveBeenCalledOnce();
  });

  it('switches quietly when the page is already the new version', async () => {
    const next = worker(true);
    const { notice } = run(registration({ waiting: next }));
    await settle();
    expect(next.told).toEqual(['SKIP_WAITING']);
    expect(notice).not.toHaveBeenCalled();
  });

  it('notices a version that arrives during the visit', async () => {
    const next = worker(false);
    const reg = registration({});
    const { notice } = run(reg);
    reg.installing = next as any;
    reg.dispatchEvent(new Event('updatefound'));
    next.dispatchEvent(new Event('statechange'));
    await settle();
    expect(notice).toHaveBeenCalledOnce();
  });

  it('says nothing on the very first install', async () => {
    const next = worker(false);
    const { notice } = run(registration({ active: null, waiting: next }));
    await settle();
    expect(notice).not.toHaveBeenCalled();
    expect(next.told).toEqual([]);
  });
});

describe('updates the browser reports late or twice', () => {
  it('follows a worker that was already installing when registration finished', async () => {
    const next = Object.assign(worker(false), { state: 'installing' });
    const reg = registration({ installing: next });
    const { notice } = run(reg);
    next.state = 'installed';
    next.dispatchEvent(new Event('statechange'));
    await settle();
    expect(notice).toHaveBeenCalledOnce();
    // Trình duyệt còn báo updatefound cho chính worker đó: không hỏi hai lần.
    const listen = vi.spyOn(next, 'addEventListener');
    reg.dispatchEvent(new Event('updatefound'));
    expect(listen).not.toHaveBeenCalled();
  });

  it('just reloads when the waiting worker is gone by the time the button is pressed', async () => {
    for (const state of ['activating', 'activated', 'redundant']) {
      const next = worker(false);
      const { reload, notice } = run(registration({ waiting: next }));
      await settle();
      next.state = state;
      notice.mock.calls[0][0]();
      expect(reload, state).toHaveBeenCalledOnce();
      expect(next.told).toEqual([]);
    }
  });
});

describe('the committed switch', () => {
  const container = () => {
    const update = vi.fn(async () => {});
    return {
      update,
      register: vi.fn(async () => registration({})),
      getRegistration: vi.fn(async () => ({ update })),
    };
  };

  it('registers when on', async () => {
    const c = container();
    await connect(c as any, false, 'x', () => {});
    expect(c.register).toHaveBeenCalledWith('sw.js');
  });

  it('registers nothing when off, but lets an old worker find the replacement', async () => {
    const c = container();
    await connect(c as any, true, 'x', () => {});
    expect(c.register).not.toHaveBeenCalled();
    expect(c.update).toHaveBeenCalled();
  });
});

describe('waiting for a quiet moment', () => {
  const start = (images: () => { complete: boolean }[]) => {
    vi.useFakeTimers();
    const run = vi.fn();
    whenQuiet(run, images);
    return run;
  };
  afterEach(() => void vi.useRealTimers());

  it('waits for the first photos, then runs once', async () => {
    const photo = { complete: false };
    const run = start(() => [photo]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(run).not.toHaveBeenCalled();
    photo.complete = true;
    await vi.advanceTimersByTimeAsync(1000);
    expect(run).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(run).toHaveBeenCalledOnce();
  });

  it('does not wait more than four seconds, with slow photos or none', async () => {
    for (const images of [() => [{ complete: false }], () => []]) {
      const run = start(images);
      await vi.advanceTimersByTimeAsync(3500);
      expect(run).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1500);
      expect(run).toHaveBeenCalledOnce();
    }
  });
});
