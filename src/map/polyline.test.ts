import { describe, expect, it } from 'vitest';
import { decodeLine, encodeLine, simplify } from './polyline';

describe('polyline', () => {
  const line: [number, number][] = [[108.0381, 12.6676], [108.04, 12.67], [107.80879, 12.87357]];

  it('round-trips at 5 decimals', () => {
    expect(decodeLine(encodeLine(line))).toEqual(line);
  });

  it('matches the Google reference string', () => {
    expect(encodeLine([[-120.2, 38.5], [-120.95, 40.7], [-126.453, 43.252]])).toBe('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
  });

  it('drops points closer to the chord than the tolerance and keeps the ends', () => {
    const zig: [number, number][] = [[108, 12], [108.001, 12.00001], [108.002, 12], [108.003, 12.01], [108.004, 12]];
    expect(simplify(zig, 20)).toEqual([[108, 12], [108.002, 12], [108.003, 12.01], [108.004, 12]]);
    expect(simplify(zig.slice(0, 2), 20)).toEqual(zig.slice(0, 2));
  });
});
