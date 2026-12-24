import { describe, expect, it, vi } from 'vitest';
import { watchUpdates } from './register';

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
