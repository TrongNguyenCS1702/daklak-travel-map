// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { focusSoon } from './focusSoon';

const button = (id: string) => {
  const b = document.createElement('button');
  b.id = id;
  document.body.append(b);
  return b;
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('focusSoon', () => {
  it('waits for a target that is still loading', () => {
    focusSoon('#dich');
    vi.advanceTimersByTime(200);
    const target = button('dich');
    vi.advanceTimersByTime(100);
    expect(document.activeElement).toBe(target);
  });
  it('gives up once focus is somewhere else than the body', () => {
    const content = button('noi-dung');
    focusSoon('#dich');
    vi.advanceTimersByTime(200);
    const mine = button('khac');
    mine.focus();
    vi.advanceTimersByTime(100);
    button('dich');
    vi.advanceTimersByTime(5000);
    expect(document.activeElement).toBe(mine);
    expect(document.activeElement).not.toBe(content);
  });
  it('keeps trying while focus still sits on the control that was pressed', () => {
    const pressed = button('bam');
    pressed.focus();
    focusSoon('#dich');
    vi.advanceTimersByTime(200);
    const target = button('dich');
    vi.advanceTimersByTime(100);
    expect(document.activeElement).toBe(target);
  });
});
