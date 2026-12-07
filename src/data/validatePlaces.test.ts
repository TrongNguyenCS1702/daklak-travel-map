import { describe, it, expect } from 'vitest';
import { validatePlaces } from './validatePlaces';

const valid = () => ({
  id: 'dray-nur',
  name: 'Thác Dray Nur',
  category: 'thien-nhien',
  tier: 'goi-y',
  cluster: 'nam-serepok',
  lngLat: [107.9, 12.53],
  durationMin: 150,
  bestSlot: 'chieu',
  why: 'Thác lớn trên sông Serepôk.',
  tips: [],
  photos: [{ src: '/photos/a.webp', credit: 'Ai đó', license: 'CC BY-SA 4.0', sourceUrl: 'https://commons.wikimedia.org/x' }],
  sources: ['https://example.org'],
  verifiedAt: '2026-12-07',
});

describe('validatePlaces', () => {
  it('accepts a valid place', () => {
    const r = validatePlaces([valid()]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.places).toHaveLength(1);
  });
  it('rejects duplicate ids', () => {
    const r = validatePlaces([valid(), valid()]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join(' ')).toContain('dray-nur');
  });
  it('rejects coordinates outside the Đắk Lắk highland box', () => {
    expect(validatePlaces([{ ...valid(), lngLat: [109.2, 13.1] }]).ok).toBe(false);
    expect(validatePlaces([{ ...valid(), lngLat: [108.0, 11.5] }]).ok).toBe(false);
  });
  it('rejects missing photos credit', () => {
    const p = valid();
    p.photos[0].credit = '';
    expect(validatePlaces([p]).ok).toBe(false);
  });
  it('rejects verifiedAt not YYYY-MM-DD', () => {
    expect(validatePlaces([{ ...valid(), verifiedAt: '07/12/2026' }]).ok).toBe(false);
  });
  it('rejects durationMin <= 0', () => {
    expect(validatePlaces([{ ...valid(), durationMin: 0 }]).ok).toBe(false);
  });
  it('rejects non-array input', () => {
    expect(validatePlaces({}).ok).toBe(false);
  });
});
