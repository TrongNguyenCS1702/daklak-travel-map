// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { Pin } from './clusters';
import { createPin, updatePin } from './markers';

const pin = (over: Partial<Pin> = {}): Pin => ({
  key: 'x', kind: 'place', ids: ['x'], lngLat: [108, 12], day: null, text: '', category: 'thien-nhien', wide: false,
  name: 'Thác X', sub: '', dot: false, unverified: false, selected: false, focused: false, offsetX: 0, label: 'phai', ...over,
});
const make = (over: Partial<Pin> = {}) => {
  const el = createPin({ onPick: () => {}, onHover: () => {} });
  updatePin(el, pin(over));
  return el;
};
const coc = (el: HTMLElement) => el.querySelector('.pin__coc')!;

describe('pin states', () => {
  it('shows the category icon when not in the plan', () => {
    const el = make();
    expect(coc(el).querySelector('svg')).not.toBeNull();
    expect(el.className).toBe('pin pin--thien-nhien pin--phai');
    expect(el.getAttribute('aria-label')).toBe('Thác X');
  });

  it('shows the order on the day colour when planned', () => {
    const el = make({ day: 2, text: '3' });
    expect(el.classList.contains('pin--n2')).toBe(true);
    expect(coc(el).textContent).toBe('3');
    expect(el.getAttribute('aria-label')).toBe('Ngày 2, điểm 3: Thác X');
  });

  it('draws a low-tier place as a dot that still carries its name', () => {
    const el = make({ dot: true, label: null });
    expect(el.className).toBe('pin pin--thien-nhien pin--an pin--cham');
    expect(el.getAttribute('aria-label')).toBe('Thác X');
    expect(el.querySelector('.pin__ten')!.textContent).toBe('Thác X');
    updatePin(el, pin());
    expect(el.classList.contains('pin--cham')).toBe(false);
  });

  it('describes a cluster', () => {
    const el = make({ kind: 'cluster', ids: ['a', 'b'], text: '2', name: 'Hồ Lắk', sub: '50 phút', label: 'trai' });
    expect(el.classList.contains('pin--cum')).toBe(true);
    expect(el.querySelector('.pin__ten small')!.textContent).toBe('50 phút');
    expect(el.getAttribute('aria-label')).toBe('Hồ Lắk, 2 điểm, 50 phút. Bấm để phóng to');
  });

  it('marks selected, focused, unverified, wide and unlabelled pins', () => {
    const el = make({ selected: true, focused: true, unverified: true, wide: true, label: null });
    for (const c of ['pin--chon', 'pin--xem', 'pin--chua', 'pin--rong', 'pin--an']) expect(el.classList.contains(c)).toBe(true);
    expect(el.getAttribute('aria-current')).toBe('true');
    expect(el.getAttribute('aria-label')).toBe('Thác X, chưa xác minh còn mở');
    updatePin(el, pin());
    expect(el.className).toBe('pin pin--thien-nhien pin--phai');
    expect(el.hasAttribute('aria-current')).toBe(false);
  });

  it('keeps the classes MapLibre put on the root', () => {
    const el = make();
    el.classList.add('maplibregl-marker', 'maplibregl-marker-anchor-bottom');
    updatePin(el, pin({ selected: true }));
    expect(el.classList.contains('maplibregl-marker')).toBe(true);
  });

  it('reports picks and hover with the ids it stands for', () => {
    const onPick = vi.fn();
    const onHover = vi.fn();
    const el = createPin({ onPick, onHover });
    updatePin(el, pin({ ids: ['a', 'b'] }));
    el.click();
    expect(onPick).toHaveBeenCalledWith(['a', 'b']);
    el.dispatchEvent(new Event('pointerenter'));
    el.dispatchEvent(new Event('pointerleave'));
    expect(onHover.mock.calls).toEqual([['a'], [null]]);
  });

  // MapLibre ghi transform inline lên phần tử gốc; CSS không được tranh chỗ đó.
  it('has no CSS transform or position on the marker root', () => {
    const css = readFileSync('src/map/map.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const offenders = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
      ([, selectors, body]) =>
        selectors.split(',').some((s) => /^\.(pin(--[\w-]+)?|goc)(:[\w-]+)?$/.test(s.trim().split(/\s+/).pop()!)) &&
        /(^|;)\s*(transform|rotate|translate|scale|position)\s*:/.test(body),
    );
    expect(offenders.map((m) => m[1].trim())).toEqual([]);
  });
});
