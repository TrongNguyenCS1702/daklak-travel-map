import { describe, expect, it } from 'vitest';
import { packRoutes, routeLookup } from './routePack';

type P = [number, number];
const A: P = [108, 12];
const B: P = [108.01, 12];
const C: P = [108.02, 12.01];
const D: P = [108.03, 12];
const E: P = [108.04, 12.02];
/** Chung đoạn A-B-C; `spur` đi quá rồi quay đầu giữa đường. */
const lines: Record<string, P[]> = {
  'a|d': [A, B, C, D],
  'a|e': [A, B, C, E],
  'd|e': [D, C, E],
  'a|spur': [A, B, C, B],
};

describe('packed road lines', () => {
  const packed = packRoutes(lines);
  const road = routeLookup(JSON.parse(JSON.stringify(packed)));

  it('gives back every line point for point, in either direction', () => {
    for (const [key, points] of Object.entries(lines)) {
      const [from, to] = key.split('|');
      expect(road(from, to), key).toEqual(points);
      expect(road(to, from), key).toEqual([...points].reverse());
    }
  });

  it('keeps a road between two places that share one spot', () => {
    expect(routeLookup(packRoutes({ 'p|q': [A, A, A] }))('p', 'q')).toEqual([A, A]);
  });

  it('knows nothing about a pair it was not given', () => {
    expect(road('a', 'nowhere')).toBeUndefined();
    expect(road('e', 'spur')).toBeUndefined();
  });

  it('stores a shared stretch once', () => {
    const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`x${i}|y`, [A, B, C, D, E] as P[]]));
    const small = packRoutes(many);
    expect(small.chains).toHaveLength(1);
    expect(small.lines.join('')).toHaveLength(30 * 2);
  });
});
