import { describe, expect, it } from 'vitest';
import type { Place } from '../data/types';
import { travelText } from './travelText';

const land = {} as Place;
const camp = { board: { lngLat: [108.1785, 12.417], label: 'bến' } } as Place;

describe('travelText', () => {
  it('chặng đường bộ ghi lái, chặng qua hồ ghi gồm thuyền', () => {
    expect(travelText('20 phút', land, land)).toBe('20 phút lái');
    expect(travelText('20 phút', undefined, camp)).toBe('20 phút đi, gồm thuyền');
    expect(travelText('20 phút', camp)).toBe('20 phút đi, gồm thuyền');
  });
  it('hai điểm trong cùng khu thì không qua thuyền', () => {
    expect(travelText('5 phút', camp, camp)).toBe('5 phút đi');
  });
});
