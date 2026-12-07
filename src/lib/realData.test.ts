import { describe, it, expect } from 'vitest';
import { PLACES } from '../data/places';
import { driveMinutes } from './driveTime';
import { DEFAULT_PLANS } from './defaultPlans';
import { activeSlotKeys, slotLoad } from './itinerary';

describe('real data', () => {
  it('default plans contain only existing place ids and none is overloaded', () => {
    const ids = new Set(PLACES.map((p) => p.id));
    for (const plan of Object.values(DEFAULT_PLANS)) {
      for (const list of Object.values(plan.slots)) {
        for (const id of list ?? []) expect(ids.has(id), id).toBe(true);
      }
      for (const key of activeSlotKeys(plan.days)) {
        const load = slotLoad(plan, key, PLACES, driveMinutes);
        expect(load.overloaded, `${plan.days} ${key} ${load.usedMin}/${load.capacityMin}`).toBe(false);
      }
    }
  });
});
