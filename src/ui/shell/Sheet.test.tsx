// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Sheet from './Sheet';
import type { Level } from './sheetLevels';

const heights = { thap: 76, vua: 348, cao: 700 };

function Harness({ onPick = () => {}, start = 'vua' as Level }) {
  const [level, setLevel] = useState<Level>(start);
  return (
    <Sheet mode="sheet" label="Danh sách" level={level} heights={heights} onLevelChange={setLevel}>
      <button type="button" onClick={onPick}>
        một điểm
      </button>
    </Sheet>
  );
}
const sheet = () => screen.getByRole('region', { name: 'Danh sách' });
const handle = () => screen.getByRole('button', { name: /(Mở rộng|Thu gọn) danh sách/ });
/** jsdom không có PointerEvent đầy đủ: tự gắn toạ độ và thời gian. */
const pointer = (el: Element, type: string, y: number, at: number, buttons = type === 'pointerup' ? 0 : 1) => {
  const e = new MouseEvent(type, { bubbles: true, clientX: 0, clientY: y, button: 0, buttons });
  Object.defineProperty(e, 'timeStamp', { value: at });
  fireEvent(el, e);
};
const drag = (el: Element, from: number, to: number, ms: number) => {
  pointer(el, 'pointerdown', from, 1000);
  pointer(el, 'pointermove', to, 1000 + ms);
  pointer(el, 'pointerup', to, 1000 + ms);
};

afterEach(cleanup);

describe('Sheet', () => {
  it('handle cycles the three levels and reports aria-expanded', () => {
    render(<Harness />);
    expect(sheet().style.height).toBe('348px');
    expect(handle()).toHaveAttribute('aria-expanded', 'false');
    expect(handle()).toHaveAccessibleName('Mở rộng danh sách');
    fireEvent.click(handle());
    expect(sheet().style.height).toBe('700px');
    expect(handle()).toHaveAttribute('aria-expanded', 'true');
    expect(handle()).toHaveAccessibleName('Thu gọn danh sách');
    fireEvent.click(handle());
    expect(sheet().style.height).toBe('76px');
  });

  it('arrow keys step one level and stop at the ends', () => {
    render(<Harness />);
    fireEvent.keyDown(handle(), { key: 'ArrowDown' });
    fireEvent.keyDown(handle(), { key: 'ArrowDown' });
    expect(sheet().style.height).toBe('76px');
    fireEvent.keyDown(handle(), { key: 'ArrowUp' });
    expect(sheet().style.height).toBe('348px');
  });

  it('follows the finger and snaps on release, without also counting a click', () => {
    render(<Harness />);
    pointer(handle(), 'pointerdown', 500, 1000);
    pointer(handle(), 'pointermove', 300, 2000);
    expect(sheet().style.height).toBe('548px');
    pointer(handle(), 'pointerup', 300, 2000);
    fireEvent.click(handle());
    expect(sheet().style.height).toBe('700px');
  });

  it('a quick flick moves one level', () => {
    render(<Harness />);
    drag(handle(), 300, 340, 40);
    expect(sheet().style.height).toBe('76px');
  });

  it('can be dragged by its content below the high level, but a tap still works', () => {
    const onPick = vi.fn();
    render(<Harness onPick={onPick} />);
    const item = screen.getByRole('button', { name: 'một điểm' });
    pointer(item, 'pointerdown', 400, 1000);
    pointer(item, 'pointerup', 402, 1100);
    fireEvent.click(item);
    expect(onPick).toHaveBeenCalledTimes(1);
    drag(item, 500, 150, 2000);
    fireEvent.click(item);
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(sheet().style.height).toBe('700px');
  });

  it('at the high level, pulling down from the top of the content lowers it', () => {
    render(<Harness start="cao" />);
    const item = screen.getByRole('button', { name: 'một điểm' });
    const touch = (type: string, y: number, at: number) => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : [{ clientX: 0, clientY: y }] });
      Object.defineProperty(e, 'timeStamp', { value: at });
      fireEvent(item, e);
    };
    touch('touchstart', 100, 1000);
    touch('touchmove', 440, 2000);
    touch('touchend', 440, 2000);
    expect(sheet().style.height).toBe('348px');
  });

  it('after a touch drag, which sends no click, the next tap still works', () => {
    const onPick = vi.fn();
    render(<Harness start="cao" onPick={onPick} />);
    const item = screen.getByRole('button', { name: 'một điểm' });
    const touch = (type: string, y: number, at: number) => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : [{ clientX: 0, clientY: y }] });
      Object.defineProperty(e, 'timeStamp', { value: at });
      fireEvent(item, e);
    };
    // Kéo nhẹ rồi thả: tấm vẫn ở mức cao.
    touch('touchstart', 100, 1000);
    touch('touchmove', 140, 2000);
    touch('touchend', 140, 2000);
    pointer(item, 'pointerdown', 200, 3000);
    pointer(item, 'pointerup', 200, 3050);
    fireEvent.click(item);
    expect(onPick).toHaveBeenCalledTimes(1);
  });

  it('forgets a press released outside: hovering back does not drag', () => {
    render(<Harness />);
    pointer(handle(), 'pointerdown', 500, 1000);
    pointer(handle(), 'pointermove', 300, 2000, 0);
    expect(sheet().style.height).toBe('348px');
  });

  it('a tap skips a level that would look the same', () => {
    const low = { thap: 76, vua: 254, cao: 254 };
    function Short() {
      const [level, setLevel] = useState<Level>('vua');
      return (
        <Sheet mode="sheet" label="Danh sách" level={level} heights={low} onLevelChange={setLevel}>
          x
        </Sheet>
      );
    }
    render(<Short />);
    fireEvent.click(handle());
    expect(sheet().style.height).toBe('76px');
    fireEvent.click(handle());
    expect(handle()).toHaveAttribute('aria-expanded', 'true');
  });

  it('a page has no handle and no fixed height', () => {
    render(
      <Sheet mode="page" label="Trang" level="vua" heights={heights} onLevelChange={() => {}}>
        x
      </Sheet>,
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('region', { name: 'Trang' }).style.height).toBe('');
  });
});
