/** Quá giờ và còn giờ tính theo giờ thật trên lịch, bằng dữ liệu thật: khách thử thấy "Quá 40 phút" mà lịch xong 16:50. */
import { describe, expect, it } from 'vitest';
import { PLACES } from '../data/places';
import { slotOptions } from '../ui/explore/slotOptions';
import { dayHealth, dayWarnings, type PlanContext } from './daySummary';
import { dayView } from './dayView';
import { DEFAULT_PLANS } from './defaultPlans';
import { driveMinutes } from './driveTime';
import { addCustom, addToSlot, type DayNumber, type Plan } from './itinerary';
import { driveOf, mk, planOf } from './planFixtures';
import { slotLoad, slotTimeline } from './timeline';
import { tripDays } from './tripDate';

const real: PlanContext = { places: PLACES, drive: driveMinutes };
const START = '2027-01-16';
const over = (plan: Plan, day: DayNumber, ctx = real) => dayWarnings(plan, day, ctx).filter((w) => w.kind === 'qua-gio');

describe('a day by the real clock', () => {
  // Ăn trưa ở hồ Lắk, lái hơn một tiếng ra thác, rồi cà phê gần thác.
  const falls = planOf({ '1-sang': ['ho-lak', 'buon-jun'], '1-trua': ['lak-leo'], '1-chieu': ['dray-nur', 'serepok-essence'], '1-toi': ['ca-te-quan'] }, 2.5, { startDate: START });

  it('does not call Dray Nur then Sêrêpốk Essence too long: the drive starts when lunch ends', () => {
    expect(driveMinutes('lak-leo', 'dray-nur')).toBeGreaterThan(45);
    expect(slotTimeline(falls, '1-chieu', PLACES, driveMinutes).at(-1)!.leaveMin).toBeLessThanOrEqual(1080);
    expect(over(falls, 1)).toEqual([]);
  });

  it('says the same number in the warning, the day view and the slot picker', () => {
    const plan = addCustom(falls, '1-chieu', { title: 'Ngủ trưa', durationMin: 150 });
    const [w] = over(plan, 1);
    const load = slotLoad(plan, '1-chieu', PLACES, driveMinutes);
    const last = slotTimeline(plan, '1-chieu', PLACES, driveMinutes).at(-1)!;
    expect(w).toMatchObject({ slot: '1-chieu', overMin: load.usedMin - load.capacityMin });
    expect(last.leaveMin - 1080).toBe(load.usedMin - load.capacityMin);
    const museum = PLACES.find((p) => p.id === 'bao-tang-dak-lak')!;
    expect(slotOptions(plan, museum, PLACES, driveMinutes).find((o) => o.key === '1-chieu')!.freeMin).toBe(load.capacityMin - load.usedMin);
    const calm = dayView(falls, 1, real).gaps.get('1-chieu');
    const free = slotLoad(falls, '1-chieu', PLACES, driveMinutes);
    if (calm) expect(calm.freeMin).toBe(free.capacityMin - free.usedMin);
  });

  it('gives the suggested plans no overrun, before and after choosing a date', () => {
    for (const plan of Object.values(DEFAULT_PLANS))
      for (const startDate of [undefined, START])
        for (const d of tripDays(plan)) expect(over({ ...plan, startDate }, d), `${plan.days} day ${d}`).toEqual([]);
  });

  const places = [mk('a', { durationMin: 270 }), mk('b', { durationMin: 60 }), mk('c', { durationMin: 60 })];
  const near = { places, drive: driveOf({}) };
  it('lets an afternoon run right up to dinner, and not a minute more', () => {
    const plan = planOf({ '1-chieu': ['a'], '1-toi': ['b'] });
    expect(over(plan, 1, near)).toEqual([]);
    const late = { ...near, places: [mk('a', { durationMin: 275 }), ...places.slice(1)] };
    expect(over(plan, 1, late)).toEqual([expect.objectContaining({ slot: '1-chieu', overMin: 5, minor: true })]);
  });

  it('blames the slot that ran late, not the ones it pushed', () => {
    // Sáng xong 13:20, chiều vẫn 13:30: chỉ buổi sáng bị báo.
    const plan = planOf({ '1-sang': ['a', 'b'], '1-chieu': ['c'], '1-toi': [] });
    const h = dayHealth(plan, 1, near);
    expect([...h.over.keys()]).toEqual(['1-sang']);
  });

  it('counts the time a late morning took from the next slots as gone', () => {
    const plan = planOf({ '1-sang': ['a', 'b'] });
    const noon = slotLoad(plan, '1-trua', places, near.drive);
    expect(noon.capacityMin).toBe(810 - slotTimeline(plan, '1-sang', places, near.drive).at(-1)!.leaveMin);
    expect(slotOptions(addToSlot(plan, 'c', '2-sang'), places[2], places, near.drive).find((o) => o.key === '1-trua')!.fits).toBe(false);
  });
});
