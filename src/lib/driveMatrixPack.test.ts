import { describe, expect, it } from 'vitest';
import shipped from '../data/driveMatrix.json';
import { PLACES } from '../data/places';
import { packMatrix, unpackMatrix } from './driveMatrixPack';

describe('packed drive times', () => {
  it('gives back the same minutes, and leaves unknown pairs unknown', () => {
    const minutes = { 'a|b': 5, 'a|c': 0, 'b|d': 445 };
    expect(unpackMatrix(JSON.parse(JSON.stringify(packMatrix(minutes))))).toEqual(minutes);
  });

  it('refuses a time it cannot hold exactly', () => {
    expect(() => packMatrix({ 'a|b': 7 })).toThrow(/a\|b/);
    expect(() => packMatrix({ 'a|b': 450 })).toThrow(/a\|b/);
  });

  it('ships a time for every pair of places, in a small file', () => {
    const ids = ['bmt', ...PLACES.map((p) => p.id)];
    expect(Object.keys(unpackMatrix(shipped))).toHaveLength((ids.length * (ids.length - 1)) / 2);
    expect(JSON.stringify(shipped).length).toBeLessThan(8_000);
  });
});
