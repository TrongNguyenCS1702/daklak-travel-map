import { describe, expect, it } from 'vitest';
import type { PlanContext } from './daySummary';
import { freeTime } from './freeTime';
import { removeFromPlan } from './itinerary';
import { driveOf, mk, planOf, todayState } from './planFixtures';
import { type TodayLog, type TodayState } from './today';

const day = '2027-01-16';
const open = (to: string) => [{ from: '07:00', to }];
// Mọi chặng 20 phút. a 13:30–15:00, ăn tối n 18:00: rời a muộn nhất 17:40.
const places = [
  mk('a', { durationMin: 90 }),
  mk('n', { category: 'an-uong', meals: ['toi'], open: open('22:00') }),
  mk('g', { open: open('22:00') }),
  mk('shut', { open: open('13:00') }),
  mk('unknown'),
  mk('boat', { open: open('22:00'), board: { lngLat: [108, 12], label: 'bến' } }),
  mk('tour', { open: open('22:00'), startsAt: '08:00' }),
  mk('hid', { open: open('22:00'), hidden: true }),
];
const ctx: PlanContext = { places, drive: driveOf({}, 20) };
const plan = planOf({ '1-chieu': ['a'], '1-toi': ['n'] }, 2, { startDate: day });

const see = (min: number, more: Omit<TodayLog, 'date'>, p = plan, c = ctx) => {
  const log = { date: day, ...more };
  const state = todayState(p, { date: day, min }, log, c);
  return freeTime(p, state as Extract<TodayState, { phase: 'dang-di' }>, c);
};
// Tới a lúc 12:30.
const atA = { done: [], at: 'a', leftAt: 730 };

describe('freeTime', () => {
  it('at a stop: counts from arrival plus the stay, and only offers places that really fit', () => {
    const free = see(760, atA)!;
    expect([free.finishMin, free.minutes, free.next]).toEqual([840, 220, 'n']);
    expect(free.ideas.map((i) => i.id)).toEqual(['g']);
    expect(free.ideas[0]).toMatchObject({ extraMin: 20, until: 1320 });
    expect(free.ideas[0].plan.slots['1-chieu']).toEqual(['a', 'g']);
  });

  it('counts from now once the visit is over', () => {
    expect(see(900, atA)!.finishMin).toBe(900);
  });

  it('just finished a stop and not gone yet: counts from now, from that stop', () => {
    const free = see(840, { done: ['a'], leftAt: 840 })!;
    expect([free.from, free.finishMin, free.minutes]).toEqual(['a', undefined, 220]);
    expect(free.ideas.map((i) => i.id)).toEqual(['g']);
  });

  it('says nothing under an hour, on the road, or before going anywhere', () => {
    expect(see(1001, atA)).toBeUndefined(); // còn 59 phút
    expect(see(1000, atA)).toBeDefined();
    expect(see(850, { done: ['a'], to: 'n', leftAt: 840 })).toBeUndefined();
    expect(see(480, { done: [] })).toBeUndefined();
  });

  it('still says how long is free when nothing fits', () => {
    const none = { ...ctx, places: places.filter((p) => p.id !== 'g') };
    expect(see(760, atA, plan, none)).toMatchObject({ minutes: 220, ideas: [] });
  });

  it('does not offer what is already in the plan', () => {
    const p = planOf({ '1-chieu': ['a'], '1-toi': ['n'], '2-sang': ['g'] }, 2, { startDate: day });
    expect(see(760, atA, p)!.ideas).toEqual([]);
  });
});

describe('freeTime: chỉ rủ khi không đẩy lùi gì', () => {
  const cand = (patch: object = {}) => mk('g', { open: open('22:00'), ...patch });
  const world = (...list: ReturnType<typeof mk>[]): PlanContext => ({ places: list, drive: driveOf({}, 20) });
  const a = mk('a', { durationMin: 90 });
  const n = mk('n', { category: 'an-uong', meals: ['toi'], open: open('22:00') });
  const b = mk('b', { open: open('22:00') });
  const offered = (s: ReturnType<typeof see>) => s!.ideas.map((i) => i.id);

  it('never offers one that would push a later stop back', () => {
    // b cùng buổi, theo lịch 14:50: chen 15 phút vào là b lùi, còn mọi thứ khác đều ổn.
    const p = planOf({ '1-chieu': ['a', 'b'] }, 2, { startDate: day });
    const short = mk('a');
    const c = world(short, mk('b', { durationMin: 30, open: open('22:00') }), cand({ durationMin: 15 }));
    const free = see(760, atA, p, c)!;
    expect([free.minutes, offered(free)]).toEqual([60, []]);
  });

  it('must really fit before the next stop', () => {
    // Theo lịch g 15:20–16:30, lái 90 phút là vừa khít 18:00; thật thì xong a lúc 15:05, muộn 5 phút.
    const c = { places: [a, n, cand({ durationMin: 70 })], drive: driveOf({ 'g n': 90 }, 20) };
    expect(offered(see(905, atA, plan, c))).toEqual([]);
    expect(offered(see(900, atA, plan, c))).toEqual(['g']);
  });

  it('must be open when I would really get there', () => {
    expect(offered(see(760, atA, plan, world(a, n, cand({ open: [{ from: '15:00', to: '22:00' }] }))))).toEqual([]);
  });

  it('must not put me behind schedule the moment it is added', () => {
    expect(offered(see(915, atA, plan, world(a, n, cand())))).toEqual([]);
    expect(offered(see(905, atA, plan, world(a, n, cand())))).toEqual(['g']);
  });

  it('must not raise a new warning at the place it is put', () => {
    // Ngày đã lái nhiều (đường về 300 phút). Chen trước a thì không vòng, chen sau a thì lái thêm 30 phút.
    const drive = driveOf({ 'bmt n': 300, 'bmt g': 10, 'g a': 10, 'g n': 40 }, 20);
    expect(offered(see(760, atA, plan, { places: [a, n, cand()], drive }))).toEqual([]);
  });

  it('never offers a tour, even in the morning', () => {
    const p = planOf({ '1-sang': ['a'], '1-trua': ['n'] }, 2, { startDate: day });
    const lunch = mk('n', { category: 'an-uong', meals: ['trua'], open: open('22:00') });
    const at = { done: [], at: 'a', leftAt: 450 }; // tới 7:50
    expect(offered(see(480, at, p, world(a, lunch, cand())))).toEqual(['g']);
    expect(offered(see(480, at, p, world(a, lunch, cand({ startsAt: '10:00', durationMin: 30 }))))).toEqual([]);
  });

  it('says nothing is left when the slot is already full', () => {
    const long = mk('a', { durationMin: 240 });
    expect(see(760, atA, plan, world(long, n, cand()))?.ideas ?? []).toEqual([]);
  });

  it('leaves alone what is waiting in "Chưa xếp"', () => {
    expect(offered(see(760, atA, { ...plan, unscheduled: ['g'] }))).toEqual([]);
  });

  it('works when the arrival was only assumed', () => {
    const free = see(780, { done: [], to: 'a', leftAt: 730 })!;
    expect([free.finishMin, offered(free)]).toEqual([840, ['g']]);
  });

  it('arriving before it opens: the visit starts at opening time', () => {
    const early = mk('a', { durationMin: 90, open: [{ from: '13:00', to: '22:00' }] });
    expect(see(760, atA, plan, world(early, n, cand()))!.finishMin).toBe(870);
  });

  it('arriving late leaves only the free line', () => {
    const free = see(905, { done: [], at: 'a', leftAt: 880 })!; // tới 15:00
    expect([free.finishMin, free.minutes, offered(free)]).toEqual([990, 70, []]);
  });

  it('keeps counting after midnight', () => {
    // x 18:00–23:30, a 23:50–0:50, b mở 2:30 nên giờ rời là 2:10.
    const night = world(
      mk('x', { durationMin: 330 }),
      mk('a'),
      mk('b', { open: [{ from: '02:30', to: '05:00' }] }),
      cand({ durationMin: 15, open: [{ from: '00:00', to: '00:00' }] }),
    );
    const p = planOf({ '1-toi': ['x', 'a', 'b'] }, 2, { startDate: day });
    const log = { date: day, done: ['x', 'a'], leftAt: 60 };
    const state = todayState(p, { date: '2027-01-17', min: 60 }, log, night) as Extract<TodayState, { phase: 'dang-di' }>;
    expect(freeTime(p, state, night)).toMatchObject({ minutes: 70, from: 'a' });
  });

  it('gives the same offer again once the addition is undone', () => {
    const first = see(760, atA)!;
    const added = first.ideas[0].plan;
    expect(see(760, atA, added)!.ideas).toEqual([]);
    expect(see(760, atA, removeFromPlan(added, 'g'))!.ideas).toEqual(first.ideas);
  });

  describe('when the next stop sits before this one in the plan', () => {
    // a đã đi trước, b còn lại là điểm kế.
    const nextAfterAdding = (s: ReturnType<typeof see>, c: PlanContext, min: number) => {
      const log = { date: day, done: ['a'], leftAt: min };
      const after = todayState(s!.ideas[0].plan, { date: day, min }, log, c) as Extract<TodayState, { phase: 'dang-di' }>;
      return after.stops[after.nextIndex!].id;
    };

    it('puts the added place in front of it, so it becomes the next stop', () => {
      // b là tour 9:00 nên chen trước nó không đẩy nó đi đâu.
      const p = planOf({ '1-sang': ['b', 'a'] }, 2, { startDate: day });
      const c = world(mk('a', { durationMin: 30 }), mk('b', { startsAt: '09:00', open: open('22:00') }), cand({ durationMin: 30 }));
      const free = see(440, { done: ['a'], leftAt: 440 }, p, c)!;
      expect([free.next, offered(free)]).toEqual(['b', ['g']]);
      expect(free.ideas[0].plan.slots['1-sang']).toEqual(['g', 'b', 'a']);
      expect(nextAfterAdding(free, c, 440)).toBe('g');
    });

    it('uses an earlier slot when the time is still earlier', () => {
      const p = planOf({ '1-chieu': ['b'], '1-toi': ['a'] }, 2, { startDate: day });
      const c = world(a, b, cand());
      const free = see(455, { done: ['a'], leftAt: 455 }, p, c)!;
      expect([free.next, offered(free)]).toEqual(['b', ['g']]);
      expect(free.ideas[0].plan.slots['1-sang']).toEqual(['g']);
      expect(nextAfterAdding(free, c, 455)).toBe('g');
    });

    it('offers nothing rather than add behind it when being in front would push it back', () => {
      const p = planOf({ '1-chieu': ['b', 'a'] }, 2, { startDate: day });
      expect(offered(see(795, { done: ['a'], leftAt: 795 }, p, world(a, mk('b', { open: [{ from: '16:00', to: '22:00' }] }), cand())))).toEqual([]);
    });
  });

  describe('going early', () => {
    const p = planOf({ '1-chieu': ['a'], '1-toi': ['b'] }, 2, { startDate: day });

    it('says so, with the closing time, when the next stop is open anyway', () => {
      expect(see(760, atA, p, world(a, b, cand()))!.early).toEqual({ until: 1320 });
    });

    it('tells round-the-clock and past-midnight places from unknown hours', () => {
      const early = (hours: { from: string; to: string }) => see(760, atA, p, world(a, mk('b', { open: [hours] }), cand()))!.early;
      expect(early({ from: '00:00', to: '00:00' })).toEqual({ allDay: true });
      expect(early({ from: '10:00', to: '02:00' })).toEqual({ until: 1560 });
    });

    it('says when the hours are unknown', () => {
      expect(see(760, atA, p, world(a, mk('b'), cand()))!.early).toEqual({});
    });

    it('says nothing for a meal, a tour, or a place still shut', () => {
      expect(see(760, atA)!.early).toBeUndefined();
      expect(see(760, atA, p, world(a, mk('b', { open: [{ from: '17:00', to: '22:00' }] }), cand()))!.early).toBeUndefined();
      expect(see(760, atA, p, world(a, mk('b', { open: open('22:00'), startsAt: '18:00' }), cand()))!.early).toBeUndefined();
    });
  });

  it('after lunch offers places to see and coffee, not another meal', () => {
    const lunch = mk('l', { category: 'an-uong', meals: ['trua'], open: open('22:00') });
    const food = mk('f', { category: 'an-uong', open: open('22:00') });
    const p = planOf({ '1-trua': ['l'], '1-toi': ['n'] }, 2, { startDate: day });
    const c = world(lunch, n, food, cand({ category: 'ca-phe' }));
    // Đang ở quán trưa từ 11:00.
    expect(offered(see(670, { done: [], at: 'l', leftAt: 640 }, p, c))).toEqual(['g']);
    // Vừa ăn xong, chưa đi.
    expect(offered(see(730, { done: ['l'], leftAt: 730 }, p, c))).toEqual(['g']);
  });
});
