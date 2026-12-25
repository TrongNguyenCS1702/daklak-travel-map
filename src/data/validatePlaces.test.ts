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

describe('validatePlaces: trạng thái và liên hệ', () => {
  it('accepts the optional status, precision, phone and photo alt fields', () => {
    const p = { ...valid(), unverified: true, hidden: true, coordPrecision: 'xa', phone: '0916 434 478' };
    expect(validatePlaces([{ ...p, photos: [{ ...p.photos[0], alt: 'Thác nước' }] }]).ok).toBe(true);
  });
  it('rejects wrong values for them', () => {
    for (const bad of [{ unverified: false }, { hidden: 'yes' }, { coordPrecision: 'diem' }, { phone: '' }])
      expect(validatePlaces([{ ...valid(), ...bad }]).ok, JSON.stringify(bad)).toBe(false);
    const p = valid();
    expect(validatePlaces([{ ...p, photos: [{ ...p.photos[0], alt: '' }] }]).ok).toBe(false);
  });
});

describe('validatePlaces: nguồn https', () => {
  it('rejects http sources and photo source links', () => {
    const p = valid();
    expect(validatePlaces([{ ...p, sources: ['http://example.org'] }]).ok).toBe(false);
    expect(validatePlaces([{ ...p, photos: [{ ...p.photos[0], sourceUrl: 'http://example.org/x' }] }]).ok).toBe(false);
  });
});

describe('validatePlaces: trường cho gợi ý', () => {
  const full = {
    open: [{ days: [0, 6], from: '17:00', to: '01:00' }, { from: '07:30', to: '11:30' }],
    highlights: ['Ngắm thác'], goodFor: ['mua-nang', 'chay'], dishes: ['Bún đỏ'], meals: ['trua', 'khuya'],
    priceFrom: 30_000, priceTo: 50_000, priceNote: 'một tô', singleSource: true,
  };
  it('accepts them all, and a noon best slot', () => {
    expect(validatePlaces([{ ...valid(), ...full, bestSlot: 'trua' }])).toMatchObject({ ok: true });
  });
  it('rejects wrong values', () => {
    for (const bad of [
      { open: [] }, { open: [{ from: '7:00', to: '17:00' }] }, { open: [{ from: '07:00', to: '24:30' }] },
      { open: [{ days: [7], from: '07:00', to: '17:00' }] }, { open: [{ days: [], from: '07:00', to: '17:00' }] },
      { highlights: 'x' }, { highlights: [''] }, { highlights: ['x'.repeat(201)] }, { highlights: Array(11).fill('x') },
      { dishes: Array(21).fill('x') }, { goodFor: ['dep'] }, { meals: ['xe'] }, { priceFrom: -1 }, { priceTo: 1.5 },
      { priceFrom: 60_000, priceTo: 50_000 }, { priceNote: '' }, { priceNote: 'x'.repeat(201) }, { singleSource: false },
    ])
      expect(validatePlaces([{ ...valid(), ...bad }]).ok, JSON.stringify(bad)).toBe(false);
  });
});

describe('validatePlaces: chỗ lên thuyền', () => {
  it('cần toạ độ trong vùng và nhãn', () => {
    const board = { lngLat: [108.1785, 12.417], label: 'bến' };
    expect(validatePlaces([{ ...valid(), board }]).ok).toBe(true);
    for (const bad of [null, 'bến', { label: 'bến' }, { lngLat: [109.2, 13.1], label: 'bến' }, { lngLat: board.lngLat, label: '' }])
      expect(validatePlaces([{ ...valid(), board: bad }]).ok).toBe(false);
  });
});
