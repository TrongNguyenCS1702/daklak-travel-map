import { describe, expect, it } from 'vitest';
import { PLACES } from '../data/places';
import { dayView, type DayView } from './dayView';
import { cachedDayView, CTX_READS, PLAN_READS } from './dayViewCache';
import { driveMinutes } from './driveTime';
import { addToSlot, removeFromPlan, setDayStart, type DayNumber, type Plan } from './itinerary';
import { randomPlan, seeded } from './planFixtures';

const ids = PLACES.filter((p) => !p.hidden).map((p) => p.id);
const base = { places: PLACES, drive: driveMinutes };
const DAYS: DayNumber[] = [1, 2, 3];
// `reorder.plan` chép cả lịch lúc tính (kể cả ghi chú); bảng lịch chỉ lấy `slots` của nó (DayTop).
const read = (v: DayView) => ({ ...v, reorder: v.reorder && { savedMin: v.reorder.savedMin, slots: v.reorder.plan.slots } });

describe('remembered day views', () => {
  // Nhớ kết quả không được đổi kết quả: so với tính thẳng qua nhiều lịch và nhiều lần sửa nối nhau.
  // Hơn trăm lần tính cả ngày: máy bận thì quá 5 giây mặc định.
  it('always equals computing the day afresh, across many plans and edits', { timeout: 30_000 }, () => {
    const rand = seeded(11);
    for (let n = 0; n < 4; n++) {
      let plan = randomPlan(rand, ids, 3, 1 + (n % 3), n % 2 ? '2027-01-18' : undefined);
      const liked = new Set(ids.filter(() => rand() < 0.05));
      const edits: ((p: Plan) => Plan)[] = [
        (p) => p,
        (p) => addToSlot(p, ids[n], '2-chieu'),
        (p) => removeFromPlan(p, ids[n]),
        (p) => setDayStart(p, 2, 330),
        (p) => ({ ...p, notes: { [ids[n]]: 'ghi chú' } }),
        (p) => ({ ...p, startDate: '2027-01-20' }),
      ];
      for (const edit of edits) {
        plan = edit(plan);
        for (const day of DAYS) expect(read(cachedDayView(plan, day, { ...base, liked }))).toEqual(read(dayView(plan, day, { ...base, liked })));
      }
    }
  });

  it('does not work a day out again until something it reads changes', () => {
    const plan = randomPlan(seeded(5), ids, 3, 2);
    const liked = new Set<string>();
    const first = cachedDayView(plan, 1, { ...base, liked });
    expect(cachedDayView({ ...plan, notes: { x: 'y' } }, 1, { ...base, liked })).toBe(first);
    expect(cachedDayView(plan, 2, { ...base, liked })).not.toBe(first);
    expect(cachedDayView(plan, 1, { ...base, liked })).toBe(first);
    expect(cachedDayView(plan, 1, { ...base, liked: new Set([ids[0]]) })).not.toBe(first);
    expect(cachedDayView({ ...plan, startDate: '2027-01-16' }, 1, { ...base, liked })).not.toBe(first);
  });

  // Giữ nguyên `slots` (khoá của WeakMap): chỉ trường được sửa mới nói là phải tính lại.
  it.each([
    ['custom', (p: Plan): Plan => ({ ...p, custom: {} })],
    ['unscheduled', (p: Plan): Plan => ({ ...p, unscheduled: [ids[1]] })],
    ['days', (p: Plan): Plan => ({ ...p, days: 2 })],
  ])('works a day out again when only %s changes', (_, edit) => {
    const plan = randomPlan(seeded(5), ids, 3, 2);
    const first = cachedDayView(plan, 1, base);
    expect(cachedDayView(edit(plan), 1, base)).not.toBe(first);
  });

  // Chặn quên: dayView bắt đầu đọc thêm một trường mà trường đó không nằm trong khoá thì đỏ.
  it('keys on every field of the plan and the context that a day view reads', () => {
    const read = new Set<string>();
    const watch = <T extends object>(target: T, prefix: string): T => {
      // `{ ...plan }` cũng đọc từng trường, nhưng hỏi mô tả thuộc tính trước: chép thì không tính là đọc.
      let copying: PropertyKey | undefined;
      return new Proxy(target, {
        getOwnPropertyDescriptor: (t, k) => ((copying = k), Reflect.getOwnPropertyDescriptor(t, k)),
        get: (t, k) => {
          if (copying !== k) read.add(prefix + String(k));
          copying = undefined;
          return Reflect.get(t, k);
        },
      });
    };
    const rand = seeded(11);
    for (let n = 0; n < 3; n++) {
      const plan: Plan = { ...randomPlan(rand, ids, 3, 1 + n, '2027-01-18'), people: 2, notes: {} };
      for (const day of DAYS) dayView(watch(plan, 'plan.'), day, watch({ ...base, liked: new Set<string>() }, 'ctx.'));
    }
    const keyed = [
      ...Object.entries(PLAN_READS).flatMap(([k, used]) => (used ? [`plan.${k}`] : [])),
      ...Object.entries(CTX_READS).flatMap(([k, used]) => (used ? [`ctx.${k}`] : [])),
    ];
    expect([...read].filter((k) => !keyed.includes(k))).toEqual([]);
  });
});
