/** Ở lại tới lúc mặt trời lặn, bằng dữ liệu thật quanh ngày 16/1/2027 (lặn khoảng 17:42). */
import { describe, expect, it } from 'vitest';
import { PLACES } from '../data/places';
import { applySuggested } from './applySuggested';
import { addsProblem, dayHealth, dayWarnings, type PlanContext } from './daySummary';
import { DEFAULT_PLANS } from './defaultPlans';
import { driveMinutes } from './driveTime';
import { openAt } from './openHours';
import { addCustom, addToSlot, movePlace, type Plan, type SlotKey } from './itinerary';
import { driveOf, mk, planOf, todayState } from './planFixtures';
import { ideasForSlot, insertIdea } from './suggest';
import { addBeforeSunset, endIndex, sunsetOf } from './sunset';
import { fmtClock, slotLoad, slotTimeline, startNote } from './timeline';
import { tripDays } from './tripDate';
import { warningText } from './warningText';

const real: PlanContext = { places: PLACES, drive: driveMinutes };
const START = '2027-01-16';
const byId = new Map(PLACES.map((p) => [p.id, p]));
const line = (plan: Plan, key: SlotKey, ctx = real) => slotTimeline(plan, key, ctx.places, ctx.drive);
const trip = (slots: Plan['slots']) => planOf(slots, 2.5, { startDate: START });

describe('a sunset place at the end of the afternoon', () => {
  const falls = trip({ '1-trua': ['lak-leo'], '1-chieu': ['dray-nur', 'serepok-essence'], '1-toi': ['ca-te-quan'] });

  it('is left about ten minutes after sunset, and dinner follows', () => {
    const [, cafe] = line(falls, '1-chieu');
    const sunset = sunsetOf(falls, 1, byId.get('serepok-essence')!.lngLat);
    expect(cafe.leaveMin).toBe(sunset + 10);
    expect(cafe.leaveMin - cafe.startMin).toBe(byId.get('serepok-essence')!.durationMin);
    expect(cafe.arriveMin).toBeLessThan(cafe.startMin);
    expect(startNote(byId.get('serepok-essence'), '1-chieu', cafe)).toEqual({ text: `rời điểm trước lúc ${fmtClock(cafe.startMin - cafe.driveMin)} là vừa, ${fmtClock(sunset)} mặt trời lặn`, warn: false });
    const [dinner] = line(falls, '1-toi');
    expect(dinner.arriveMin).toBe(Math.max(1080, cafe.leaveMin + driveMinutes('serepok-essence', 'ca-te-quan')));
    expect(dayWarnings(falls, 1, real)).toEqual([]);
  });

  it('keeps the wait as free time, so another stop can go in before it', () => {
    const load = slotLoad(falls, '1-chieu', PLACES, driveMinutes);
    expect(load.overloaded).toBe(false);
    const [, cafe] = line(falls, '1-chieu');
    expect(load.capacityMin - load.usedMin).toBeGreaterThanOrEqual(cafe.startMin - cafe.arriveMin);
  });

  it('as the only stop, is simply reached later', () => {
    const [only] = line(trip({ '1-trua': ['mnga-tang-bi'], '1-chieu': ['dohoho-cafe'] }), '1-chieu');
    expect(only.arriveMin).toBe(only.startMin);
    expect(only.sunsetMin).toBeGreaterThan(only.startMin);
  });

  it('does not wait in the middle of an afternoon, in a morning, or at a place best seen early', () => {
    expect(line(trip({ '1-chieu': ['dohoho-cafe', 'dray-nur'] }), '1-chieu')[0]).not.toHaveProperty('sunsetMin');
    expect(line(trip({ '1-sang': ['dohoho-cafe'] }), '1-sang')[0].startMin).toBeLessThan(600);
    expect(line(trip({ '1-chieu': ['ho-lak'] }), '1-chieu')[0].startMin).toBe(810);
  });

  it('never stays past closing, and does not wait for a sunset it would miss', () => {
    const at = (to: string) => {
      const p = mk('v', { category: 'ca-phe', goodFor: ['hoang-hon'], bestSlot: 'chieu', open: [{ from: '08:00', to }] });
      return slotTimeline(trip({ '1-chieu': ['v'] }), '1-chieu', [p], () => 10)[0];
    };
    expect(at('17:45').leaveMin).toBe(1065);
    expect(at('17:00')).toMatchObject({ startMin: 810, leaveMin: 870 });
    expect(at('17:00')).not.toHaveProperty('sunsetMin');
  });
});

describe('two sunset places in a row', () => {
  const plan = trip({ '1-chieu': ['chua-sac-tu', 'dohoho-cafe'], '1-toi': ['tiem-nuong-doc-hoang-hon'] });
  it('watches at the first and eats at the second', () => {
    const cafe = line(plan, '1-chieu').at(-1)!;
    const [dinner] = line(plan, '1-toi');
    expect(cafe.sunsetMin).toBeDefined();
    expect(dinner).not.toHaveProperty('sunsetMin');
    expect(dinner.startMin).toBeGreaterThanOrEqual(1080);
    expect(dinner.startMin).toBeLessThan(1110);
    expect(dayWarnings(plan, 1, real)).toEqual([]);
  });
});

describe('a sunset place that opens the evening', () => {
  it('starts before sunset when the afternoon is empty', () => {
    const plan = trip({ '1-trua': ['mnga-tang-bi'], '1-toi': ['tiem-nuong-doc-hoang-hon'] });
    const [t] = line(plan, '1-toi');
    expect(t.startMin).toBeLessThan(t.sunsetMin!);
    expect(t.startMin).toBeGreaterThan(1020);
    expect(dayWarnings(plan, 1, real)).toEqual([]);
  });
  it('can still run too late', () => {
    const plan = trip({ '1-toi': ['tiem-nuong-doc-hoang-hon', 'arul-coffee', 'ca-te-quan'] });
    expect(slotLoad(plan, '1-toi', PLACES, driveMinutes).overloaded).toBe(true);
  });
  it('is on time on the Today screen too', () => {
    const plan = trip({ '1-trua': ['mnga-tang-bi'], '1-toi': ['tiem-nuong-doc-hoang-hon'] });
    const state = todayState(plan, { date: START, min: 900 }, { done: ['mnga-tang-bi'] }, real);
    if (state.phase !== 'dang-di') throw new Error(state.phase);
    expect(state.lateMin).toBe(0);
    const dinner = state.stops[state.nextIndex!];
    expect(dinner.projectedStartMin).toBe(line(plan, '1-toi')[0].startMin);
  });
});

describe('dinner after a late sunset', () => {
  // Hè lặn muộn hơn 18:00: bữa tối lùi lại mà không ai bị báo quá giờ.
  const places = [
    mk('v', { category: 'ca-phe', goodFor: ['hoang-hon'], bestSlot: 'chieu' }),
    mk('eat', { category: 'an-uong', durationMin: 190, meals: ['toi'], open: [{ from: '10:00', to: '23:00' }] }),
  ];
  const ctx = { places, drive: driveOf({}) };
  it('moves back without an overrun warning', () => {
    const plan = planOf({ '1-chieu': ['v'], '1-toi': ['eat'] }, 2, { startDate: '2027-07-10' });
    expect(line(plan, '1-toi', ctx)[0].arriveMin).toBeGreaterThan(1080);
    expect(dayWarnings(plan, 1, ctx)).toEqual([]);
    expect(slotLoad(plan, '1-toi', places, ctx.drive)).toMatchObject({ overloaded: false });
  });
});

describe('changes that would spoil the sunset', () => {
  const plan = trip({ '1-chieu': ['dohoho-cafe'], '1-toi': ['ca-te-quan'] });
  it('count as a problem, but removing the place does not', () => {
    const before = dayHealth(plan, 1, real);
    expect(addsProblem(before, dayHealth(addToSlot(plan, 'chua-sac-tu', '1-chieu'), 1, real))).toBe(true);
    expect(addsProblem(before, dayHealth(movePlace(plan, 'chua-sac-tu', '1-chieu', 0), 1, real))).toBe(false);
    expect(addsProblem(before, dayHealth(movePlace(plan, 'dohoho-cafe', 'unscheduled', 0), 1, real))).toBe(false);
  });
  it('are never suggested for the gap', () => {
    const ideas = ideasForSlot(plan, '1-chieu', real, { limit: 6 });
    expect(ideas.length).toBeGreaterThan(0);
    for (const i of ideas) expect(dayHealth(insertIdea(plan, i), 1, real).seen.size, i.placeId).toBe(1);
  });
});

describe('the suggested plans', () => {
  it('have no overrun and no new closing problem', () => {
    for (const plan of Object.values(DEFAULT_PLANS))
      for (const startDate of [undefined, START])
        for (const d of tripDays(plan)) {
          const found = dayWarnings({ ...plan, startDate }, d, real);
          expect(found.filter((w) => w.kind === 'qua-gio' || w.kind === 'mat-hoang-hon'), `${plan.days} day ${d}`).toEqual([]);
          for (const w of found) if (w.kind === 'dong-cua') expect(openAt(byId.get(w.placeId)!, 1, 720).state, w.placeId).toBe('dong');
        }
  });
});

describe('running late on the day itself', () => {
  const plan = trip({ '1-trua': ['lak-leo'], '1-chieu': ['dray-nur', 'serepok-essence'], '1-toi': ['ca-te-quan'] });
  const at = (min: number) => {
    const state = todayState(plan, { date: START, min }, { done: ['lak-leo'], at: 'dray-nur', leftAt: 730 }, real);
    if (state.phase !== 'dang-di') throw new Error(state.phase);
    return state;
  };

  it('never offers to drop a sunset place that can still be reached before sunset', () => {
    const state = at(1020);
    expect(state.stops[state.nextIndex!]).toMatchObject({ id: 'serepok-essence', projectedStartMin: 1040 });
    expect(state.dropToCatchUp).toBeUndefined();
  });
  it('may offer it once the sun will be down', () => {
    expect(at(1048).dropToCatchUp).toBe('serepok-essence');
  });
});

describe('an afternoon packed right up to the sunset', () => {
  const pack = (min: number, dinner: string[]) =>
    addCustom(trip({ '1-trua': ['lak-leo'], '1-chieu': ['dray-nur'], '1-toi': dinner }), '1-chieu', { title: 'Nghỉ', durationMin: min });
  it('is too long when the last stop is reached only minutes before sunset', () => {
    const plan = addCustom(trip({ '1-trua': ['lak-leo'], '1-chieu': ['dray-nur', 'serepok-essence'] }), '1-chieu', { title: 'Nghỉ', durationMin: 140 }, 1);
    const last = line(plan, '1-chieu').at(-1)!;
    expect(last.sunsetMin! - last.arriveMin).toBeLessThan(30);
    expect(last.arriveMin).toBeLessThanOrEqual(last.sunsetMin!);
    const over = dayWarnings(plan, 1, real).filter((w) => w.kind === 'qua-gio');
    expect(over).toHaveLength(1);
    expect(over[0]).not.toHaveProperty('dropId', 'serepok-essence');
  });

  it.each([[60, []], [65, []], [90, []], [90, ['ca-te-quan']]] as [number, string[]][])('is not too long after a %i minute break, dinner %j', (min, dinner) => {
    const plan = addToSlot(pack(min, dinner), 'serepok-essence', '1-chieu');
    expect(line(plan, '1-chieu').at(-1)!.sunsetMin).toBeDefined();
    expect(dayWarnings(plan, 1, real)).toEqual([]);
  });

  it('never names the sunset place as the one to drop', () => {
    const plan = planOf({ '1-toi': ['v', 'x'] }, 2, { startDate: START });
    const places = [mk('v', { category: 'ca-phe', goodFor: ['hoang-hon'], bestSlot: 'chieu', durationMin: 60 }), mk('x', { category: 'ca-phe', tier: 'goi-y', durationMin: 200 })];
    const [w] = dayWarnings(plan, 1, { places, drive: () => 10 });
    expect(w).toMatchObject({ kind: 'qua-gio', dropId: 'x' });
  });
});

describe('adding by button to an afternoon that ends with a sunset', () => {
  const plan = trip({ '1-chieu': ['dohoho-cafe'], '1-toi': ['ca-te-quan'], '2-chieu': ['dray-nur'] });
  it('goes in just before the sunset place, own items too', () => {
    expect(addBeforeSunset(plan, 'chua-sac-tu', '1-chieu', PLACES).slots['1-chieu']).toEqual(['chua-sac-tu', 'dohoho-cafe']);
    expect(addCustom(plan, '1-chieu', { title: 'Nghỉ', durationMin: 30 }, endIndex(plan, '1-chieu', PLACES)).slots['1-chieu']).toEqual(['c_1', 'dohoho-cafe']);
    expect(addBeforeSunset(plan, 'chua-sac-tu', '2-chieu', PLACES).slots['2-chieu']).toEqual(['dray-nur', 'chua-sac-tu']);
    expect(addBeforeSunset(plan, 'dohoho-cafe', '1-chieu', PLACES)).toBe(plan);
    expect(addBeforeSunset(plan, 'dohoho-cafe', 'unscheduled', PLACES).unscheduled).toEqual(['dohoho-cafe']);
  });

  it('keeps own items before the sunset when a suggested plan is taken', () => {
    const own = addCustom(trip({}), '2-chieu', { title: 'Gọi về nhà', durationMin: 10 });
    const next = applySuggested(own, trip({ '2-chieu': ['dohoho-cafe'] }), PLACES, driveMinutes);
    expect(next.slots['2-chieu']).toEqual(['c_1', 'dohoho-cafe']);
  });

  it('dragged behind it instead, says so once and lightly', () => {
    const dragged = movePlace(plan, 'chua-sac-tu', '1-chieu', 1);
    const [w, ...rest] = dayWarnings(dragged, 1, real);
    expect(rest).toEqual([]);
    expect(w).toMatchObject({ kind: 'som-hoang-hon', placeId: 'dohoho-cafe' });
    const { title, detail } = warningText(w, dragged, 1);
    expect(`${title} ${detail}`).toMatch(/^Đưa xuống cuối buổi chiều để kịp mặt trời lặn \(17:4\d\)\.$/);
  });

  it('says nothing when the sunset is watched somewhere else that day', () => {
    expect(dayWarnings(trip({ '1-chieu': ['ho-ea-kao', 'dohoho-cafe'] }), 1, real)).toEqual([]);
  });
});

describe('the words for a long wait', () => {
  it('say when to leave the stop before, as the Today screen does', () => {
    const plan = trip({ '1-trua': ['lak-leo'], '1-chieu': ['dray-nur', 'serepok-essence'], '1-toi': ['ca-te-quan'] });
    const cafe = line(plan, '1-chieu')[1];
    const leave = cafe.startMin - cafe.driveMin;
    const state = todayState(plan, { date: START, min: 850 }, { done: ['lak-leo'], at: 'dray-nur', leftAt: 730 }, real);
    expect(state).toMatchObject({ leaveByMin: leave });
    expect(startNote(undefined, '1-chieu', cafe)!.text).toBe(`rời điểm trước lúc ${fmtClock(leave)} là vừa, ${fmtClock(cafe.sunsetMin!)} mặt trời lặn`);
  });
  it('stay short for a wait of half an hour or less', () => {
    const t = { id: 'v', arriveMin: 960, startMin: 990, leaveMin: 1072, driveMin: 20, sunsetMin: 1062 };
    expect(startNote(undefined, '1-chieu', t)!.text).toBe('đến 16:00, 17:42 mặt trời lặn');
    expect(startNote(undefined, '1-chieu', { ...t, startMin: 991 })!.text).toBe('rời điểm trước lúc 16:11 là vừa, 17:42 mặt trời lặn');
  });
});

describe('dinner at a sunset place after an afternoon without one', () => {
  const plan = trip({ '1-trua': ['mnga-tang-bi'], '1-chieu': ['bao-tang-the-gioi-ca-phe'], '1-toi': ['tiem-nuong-doc-hoang-hon'] });
  it('starts early enough for the sunset, on both screens', () => {
    expect(line(plan, '1-chieu')[0].leaveMin).toBe(900);
    const [t] = line(plan, '1-toi');
    expect(t.startMin).toBe(t.sunsetMin! - 30);
    expect(dayWarnings(plan, 1, real)).toEqual([]);
    const state = todayState(plan, { date: START, min: 890 }, { done: ['mnga-tang-bi'], at: 'bao-tang-the-gioi-ca-phe', leftAt: 800 }, real);
    if (state.phase !== 'dang-di') throw new Error(state.phase);
    expect(state).toMatchObject({ lateMin: 0, leaveByMin: t.startMin - t.driveMin });
    expect(state.stops[state.nextIndex!].projectedStartMin).toBe(t.startMin);
  });
  it('starts when the afternoon lets go, and warns once the sun is down', () => {
    const until = (min: number) => addCustom(plan, '1-chieu', { title: 'Nghỉ', durationMin: min });
    const late = line(until(150), '1-toi')[0];
    expect(late.arriveMin).toBe(900 + 150 + late.driveMin);
    expect(late.sunsetMin).toBeDefined();
    expect(line(until(175), '1-toi')[0].startMin).toBeGreaterThanOrEqual(1080);
    expect(dayWarnings(until(175), 1, real).map((w) => w.kind)).toEqual(['mat-hoang-hon']);
  });
  it('gets ideas for an empty afternoon, a sunset café among them or not', () => {
    const empty = trip({ '1-trua': ['mnga-tang-bi'], '1-toi': ['tiem-nuong-doc-hoang-hon'] });
    const ideas = ideasForSlot(empty, '1-chieu', real, { limit: 5 });
    expect(ideas.length).toBeGreaterThan(0);
    for (const i of ideas) expect(dayWarnings(insertIdea(empty, i), 1, real), i.placeId).toEqual([]);
    expect(addsProblem(dayHealth(empty, 1, real), dayHealth(addToSlot(empty, 'dohoho-cafe', '1-chieu'), 1, real))).toBe(false);
  });
});
