// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { Place } from '../data/types';
import { applyMarkerState, createMarkerElement } from './markers';

const place = { id: 'x', name: 'Thác X', category: 'thien-nhien', tier: 'goi-y' } as Place;

describe('marker element', () => {
  it('rotates only an empty child, so icon and labels stay level', () => {
    const el = createMarkerElement(place, () => {});
    expect(el.dataset.placeId).toBe('x');
    expect(el.getAttribute('aria-label')).toBe('Thác X');
    const drop = el.querySelector('.pin__drop')!;
    expect(drop.childNodes).toHaveLength(0);
    for (const sel of ['.pin__icon', '.pin__label', '.pin__later']) {
      expect(el.querySelector(sel)?.parentElement).toBe(el);
    }
  });

  it('clicks and state classes work on the root', () => {
    const onClick = vi.fn();
    const el = createMarkerElement(place, onClick);
    el.click();
    expect(onClick).toHaveBeenCalledWith('x');
    applyMarkerState(el, 'small', true);
    expect(el.classList.contains('pin--small')).toBe(true);
    expect(el.classList.contains('pin--selected')).toBe(true);
    applyMarkerState(el, 'hidden', false);
    expect(el.style.display).toBe('none');
  });

  // MapLibre ghi transform inline lên phần tử gốc; CSS không được tranh chỗ đó.
  it('has no CSS transform or position on the marker root', () => {
    const css = readFileSync('src/map/map.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const offenders = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
      ([, selectors, body]) =>
        selectors.split(',').some((s) => /^\.pin(--[\w-]+)?(:[\w-]+)?$/.test(s.trim().split(/\s+/).pop()!)) &&
        /(^|;)\s*(transform|rotate|translate|scale|position)\s*:/.test(body),
    );
    expect(offenders.map((m) => m[1].trim())).toEqual([]);
  });
});
