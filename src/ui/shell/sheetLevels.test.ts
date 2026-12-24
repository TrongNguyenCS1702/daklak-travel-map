import { describe, expect, it } from 'vitest';
import { nextLevel, sheetHeights, snapLevel } from './sheetLevels';

const h = { thap: 76, vua: 348, cao: 700 };

describe('sheetHeights', () => {
  // Khung 844 của thiết kế, trừ thanh tab 62.
  it('matches the design table', () => {
    expect(sheetHeights('kham-pha', 782)).toEqual({ thap: 76, vua: 348, cao: 708 });
    expect(sheetHeights('chi-tiet', 782)).toEqual({ thap: 132, vua: 464, cao: 782 });
    expect(sheetHeights('lich-trinh', 782)).toEqual({ thap: 212, vua: 568, cao: 782 });
  });
  it('never exceeds a short screen and stays ordered', () => {
    const s = sheetHeights('lich-trinh', 300);
    expect(s.thap).toBeLessThanOrEqual(s.vua);
    expect(s.vua).toBeLessThanOrEqual(s.cao);
    expect(s.cao).toBeLessThanOrEqual(300);
  });
});

describe('snapLevel', () => {
  it('goes to the nearest level when slow', () => {
    expect(snapLevel(120, 0.1, 'vua', h)).toBe('thap');
    expect(snapLevel(380, 0, 'vua', h)).toBe('vua');
    expect(snapLevel(600, -0.2, 'vua', h)).toBe('cao');
  });
  it('jumps one level on a flick faster than 0.5 px/ms (positive = upwards)', () => {
    expect(snapLevel(360, 0.8, 'vua', h)).toBe('cao');
    expect(snapLevel(330, -0.8, 'vua', h)).toBe('thap');
    expect(snapLevel(720, 0.8, 'cao', h)).toBe('cao');
  });
});

describe('nextLevel', () => {
  it('cycles thấp → vừa → cao → thấp', () => {
    expect([nextLevel('thap'), nextLevel('vua'), nextLevel('cao')]).toEqual(['vua', 'cao', 'thap']);
  });
});
