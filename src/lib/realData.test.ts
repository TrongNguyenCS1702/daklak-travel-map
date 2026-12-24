import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { PLACES, VISIBLE_PLACES } from '../data/places';
import type { Place } from '../data/types';
import { driveMinutes } from './driveTime';
import { DEFAULT_PLANS } from './defaultPlans';
import { activeSlotKeys, slotLoad, upgradePlan, type Plan } from './itinerary';

const byId = new Map(PLACES.map((p) => [p.id, p]));
const plans = Object.values(DEFAULT_PLANS);
const stopsOf = (plan: Plan, day: number, slots: string[]): Place[] =>
  activeSlotKeys(plan.days)
    .filter((k) => k.startsWith(`${day}-`) && slots.includes(k.split('-')[1]))
    .flatMap((k) => plan.slots[k] ?? [])
    .map((id) => byId.get(id)!);
const daysOf = (plan: Plan) => [...new Set(activeSlotKeys(plan.days).map((k) => Number(k[0])))];

describe('real data: suggested plans', () => {
  it('use each place once, and only places that are verified, shown and well located', () => {
    for (const plan of plans) {
      const ids = activeSlotKeys(plan.days).flatMap((k) => plan.slots[k] ?? []);
      expect(new Set(ids).size, `${plan.days}`).toBe(ids.length);
      for (const id of ids) {
        const p = byId.get(id);
        expect(p, id).toBeDefined();
        expect(p!.unverified, id).toBeUndefined();
        expect(p!.hidden, id).toBeUndefined();
        expect(p!.coordPrecision, id).not.toBe('xa');
      }
    }
  });

  it('fill every active slot without overloading any', () => {
    for (const plan of plans) {
      for (const key of activeSlotKeys(plan.days)) {
        expect(plan.slots[key]?.length, `${plan.days} ${key}`).toBeGreaterThan(0);
        const load = slotLoad(plan, key, PLACES, driveMinutes);
        expect(load.overloaded, `${plan.days} ${key} ${load.usedMin}/${load.capacityMin}`).toBe(false);
      }
    }
  });

  it('do not go back to an area already left during the day', () => {
    for (const plan of plans) {
      for (const day of daysOf(plan)) {
        const areas = stopsOf(plan, day, ['sang', 'chieu']).map((p) => p.cluster);
        const visited = areas.filter((c, i) => c !== areas[i - 1]);
        expect(new Set(visited).size, `${plan.days} day ${day}: ${visited}`).toBe(visited.length);
        // Buổi tối về phố.
        for (const p of stopsOf(plan, day, ['toi'])) {
          expect(['trung-tam', 'ven-bmt'], `${plan.days} day ${day} ${p.id}`).toContain(p.cluster);
        }
      }
    }
  });

  it('eat or drink at verified places in the evening, once at Arul House or on Nguyễn Khuyến', () => {
    for (const plan of plans) {
      const evenings = daysOf(plan).flatMap((d) => stopsOf(plan, d, ['toi']));
      for (const p of evenings) expect(['an-uong', 'ca-phe'], p.id).toContain(p.category);
      expect(
        evenings.some((p) => p.id === 'arul-coffee' || p.address?.includes('Nguyễn Khuyến')),
        `${plan.days}`,
      ).toBe(true);
    }
  });

  it('warn about Monday closing next to every museum stop', () => {
    for (const plan of plans) {
      for (const id of ['bao-tang-dak-lak', 'nha-day-buon-ma-thuot']) {
        const used = activeSlotKeys(plan.days).some((k) => plan.slots[k]?.includes(id));
        if (used) expect(plan.notes[id], `${plan.days} ${id}`).toMatch(/thứ Hai/);
      }
    }
    expect(byId.get('bao-tang-dak-lak')!.hours).toMatch(/thứ Hai nghỉ/);
  });

  it('survive being saved and read back unchanged', () => {
    const known = new Set(PLACES.map((p) => p.id));
    for (const plan of plans) expect(upgradePlan(plan, known)).toEqual(plan);
  });
});

describe('real data: places', () => {
  const where = (f: (p: Place) => unknown) => PLACES.filter(f).map((p) => p.id).sort();

  it('flags unverified, hidden and roughly located places', () => {
    expect(where((p) => p.unverified)).toEqual(['com-camp', 'gia-long', 'kbin-camp', 'ma-thien']);
    expect(where((p) => p.hidden)).toEqual(['banh-uot-ba-tui', 'cho-dem-bmt']);
    expect(where((p) => p.coordPrecision === 'xa')).toEqual(['com-camp', 'mo-vua-voi']);
    expect(where((p) => p.coordPrecision === 'duong')).toEqual(['kbin-camp', 'ma-thien']);
  });

  it('keeps hidden places readable but out of VISIBLE_PLACES', () => {
    expect(byId.get('cho-dem-bmt')!.name).toBeTruthy();
    expect(VISIBLE_PLACES).toEqual(PLACES.filter((p) => !p.hidden));
  });

  it('has the newly verified eating and coffee places', () => {
    const added = ['bun-do-thu', 'banh-uot-ban-me', 'bun-chia-co-cuc', 'ga-nuong-linh', 'soul-roastery', 'arul-coffee', 'aeroco-farm'];
    for (const id of added) expect(byId.has(id), id).toBe(true);
    expect(byId.get('arul-coffee')!.name).toBe('Arul House');
    expect(byId.get('aeroco-farm')!.name).toContain('Aeroco');
    expect(byId.get('soul-roastery')!.hours).toBeUndefined();
  });

  it('promises no bridge at Dray Nur and leaves out prices nobody confirmed', () => {
    const dray = byId.get('dray-nur')!;
    expect(dray.why).not.toMatch(/cầu/i);
    expect(dray.tips.join(' ')).toMatch(/cầu treo.*cuốn/i);
    expect(byId.get('ho-lak')!.ticket).toBeUndefined();
    expect(byId.get('mo-vua-voi')!.ticket).toBeUndefined();
    expect(byId.get('com-camp')!.hours).toBeUndefined();
    expect(byId.get('cau-treo-buon-don')!.tips.join(' ')).toMatch(/Mộ Vua Voi/);
  });

  it('leads with the boat and waterfall photos and describes the bamboo bridge', () => {
    expect(byId.get('ho-lak')!.photos[0].src).toBe('photos/ho-lak-2.webp');
    expect(byId.get('dray-nur')!.photos[0].src).toBe('photos/dray-nur-2.webp');
    expect(byId.get('cau-treo-buon-don')!.photos[0].alt).toMatch(/cầu tre/i);
    expect(byId.get('mo-vua-voi')!.photos.at(-1)!.alt).toMatch(/Ama Kông/);
  });

  it('points at photo files that exist', () => {
    for (const p of PLACES) for (const ph of p.photos) expect(existsSync(`public/${ph.src}`), ph.src).toBe(true);
  });
});
