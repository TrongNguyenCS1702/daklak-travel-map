import { describe, expect, it } from 'vitest';
import { validatePlaces } from './validatePlaces';
import raw from './places.json';
import { PLACES } from './places';
import { SLOTS } from './types';
import { servesMeal } from '../lib/meals';

describe('place dataset', () => {
  it('dataset passes validatePlaces', () => {
    const r = validatePlaces(raw);
    expect(r.ok ? [] : r.errors).toEqual([]);
    expect(PLACES.length).toBeGreaterThan(0);
  });

  it('has at least 11 goi-y, 10 them, 2 lan-sau', () => {
    const n = (t: string) => PLACES.filter((p) => p.tier === t).length;
    expect(n('goi-y')).toBeGreaterThanOrEqual(11);
    expect(n('them')).toBeGreaterThanOrEqual(10);
    expect(n('lan-sau')).toBeGreaterThanOrEqual(2);
  });

  it('every goi-y place has at least one photo and a why of 40-260 characters', () => {
    for (const p of PLACES.filter((x) => x.tier === 'goi-y')) {
      expect(p.photos.length, `${p.id} photos`).toBeGreaterThanOrEqual(1);
      expect(p.why.length, `${p.id} why`).toBeGreaterThanOrEqual(40);
      expect(p.why.length, `${p.id} why`).toBeLessThanOrEqual(260);
    }
  });

  it('ma-thien has unlockAt3Days true', () => {
    expect(PLACES.find((p) => p.id === 'ma-thien')?.unlockAt3Days).toBe(true);
  });

  it('no place mentions cưỡi voi as an activity', () => {
    for (const p of PLACES) {
      expect(`${p.why} ${p.tips.join(' ')}`, p.id).not.toMatch(/cưỡi voi/i);
    }
  });

});

describe('places that count as a meal', () => {
  const drink = /^(nếm )?(cà phê|cold brew|trà|sinh tố|nước)/i;
  const eats = PLACES.filter((p) => !p.hidden && SLOTS.some((s) => (s === 'trua' || s === 'toi') && servesMeal(p, s)));

  it('has at least one dish that is not a drink', () => {
    expect(eats.filter((p) => p.dishes && !p.dishes.some((d) => !drink.test(d))).map((p) => p.id)).toEqual([]);
    expect(eats.filter((p) => !p.dishes?.length).map((p) => p.id)).toEqual([]);
  });

  it('keeps Arul for its food and leaves the coffee-only places as places to sit', () => {
    const ids = eats.map((p) => p.id);
    expect(ids).toContain('arul-coffee');
    for (const id of ['lang-ca-phe-trung-nguyen', 'soul-roastery', 'amour-bistro']) expect(ids).not.toContain(id);
  });
});
