import { describe, expect, it } from 'vitest';
import { addCustom, setNote } from './itinerary';
import { bumped, defaultTicks, mergePlan, planDiff } from './mergePlans';
import type { PlanContext } from './daySummary';
import { driveOf, mk, planOf } from './planFixtures';

const places = ['a', 'b', 'c', 'd', 'e'].map((id) => mk(id)).concat(mk('big', { durationMin: 220 }));
const ctx: PlanContext = { places, drive: driveOf({}) };
const mine = planOf({ '1-sang': ['a', 'b'], '1-chieu': ['c'] });
const theirs = planOf({ '1-sang': ['b', 'a'], '2-sang': ['c'], '1-chieu': ['d'] });

describe('planDiff', () => {
  it('lists added, removed and moved places, not a change of order', () => {
    expect(planDiff(mine, theirs)).toEqual([
      { kind: 'them', id: 'd', from: null, to: '1-chieu' },
      { kind: 'doi', id: 'c', from: '1-chieu', to: '2-sang' },
    ]);
    expect(planDiff(mine, planOf({ '1-sang': ['a'], '1-chieu': ['c'] }))).toEqual([{ kind: 'bo', id: 'b', from: '1-sang', to: null }]);
    expect(planDiff(mine, mine)).toEqual([]);
  });

  it('lists what the other person keeps unscheduled and I do not have at all', () => {
    const t = { ...addCustom(mine, 'unscheduled', { title: 'Mua quà', durationMin: 30 }), unscheduled: ['e', 'a', 'c_1'] };
    expect(planDiff(mine, t)).toEqual([
      { kind: 'them', id: 'e', from: null, to: null },
      { kind: 'them', id: 'c_1', from: null, to: null, title: 'Mua quà' },
    ]);
    const merged = mergePlan(mine, t, new Set(['e', 'c_1']), ctx);
    expect([merged.unscheduled, merged.custom.c_1?.title]).toEqual([['e', 'c_1'], 'Mua quà']);
    expect(planDiff({ ...mine, unscheduled: ['e'] }, { ...mine, unscheduled: ['e'] })).toEqual([]);
  });

  it('measures against my trip length: their later days count as unscheduled', () => {
    const long = planOf({ '1-sang': ['a', 'b'], '3-sang': ['c', 'e'] }, 3);
    expect(planDiff(mine, long)).toEqual([
      { kind: 'them', id: 'e', from: null, to: null, beyond: '3-sang' },
      { kind: 'doi', id: 'c', from: '1-chieu', to: null, beyond: '3-sang' },
    ]);
    expect(mergePlan(mine, long, new Set(['c', 'e']), ctx).unscheduled).toEqual(['e', 'c']);
  });

  it('matches custom items by what they are, and renames theirs when the id is taken', () => {
    const m = addCustom(mine, '1-trua', { title: 'Trả phòng', durationMin: 30 });
    const t = addCustom(addCustom(mine, '1-trua', { title: 'Ăn trưa', durationMin: 60 }), '2-sang', { title: 'Trả phòng', durationMin: 30 });
    expect(planDiff(m, t)).toEqual([
      { kind: 'them', id: 'c_2', from: null, to: '1-trua', title: 'Ăn trưa' },
      { kind: 'doi', id: 'c_1', from: '1-trua', to: '2-sang', title: 'Trả phòng' },
    ]);
    const merged = mergePlan(m, t, new Set(['c_2']), ctx);
    expect(merged.custom.c_2).toEqual({ title: 'Ăn trưa', durationMin: 60 });
    expect(merged.slots['1-trua']).toEqual(['c_1', 'c_2']);
  });
});

describe('defaultTicks', () => {
  const lake = ['ho', 'jun'].map((id) => mk(id, { cluster: 'ho-lak' }));
  const city = ['q', 'r'].map((id) => mk(id));
  const all: PlanContext = { places: [...places, ...lake, ...city], drive: driveOf({}) };
  const ticks = (m: ReturnType<typeof planOf>, t: ReturnType<typeof planOf>) => [...defaultTicks(m, t, all)];

  it('takes an addition that has room, and nothing that changes what I have', () => {
    expect(ticks(mine, theirs)).toEqual(['d']);
    expect(ticks(mine, planOf({ '1-sang': ['a'] }))).toEqual([]);
  });

  it('leaves an addition whose slot is full', () => {
    const t = planOf({ '1-sang': ['a', 'b', 'big'], '1-chieu': ['c'] });
    expect(ticks(mine, t)).toEqual([]);
    expect([...bumped(mine, t, new Set(), all)]).toEqual(['big']);
  });

  it('leaves an addition that belongs with a place they moved and I have not agreed to move', () => {
    const m = planOf({ '1-sang': ['ho'], '2-sang': ['a'] });
    const t = planOf({ '2-sang': ['ho', 'jun'], '1-sang': ['a'] });
    expect(ticks(m, t)).toEqual([]);
    // Điểm trong phố thì đâu cũng gần, không tính là đi theo cụm.
    expect(ticks(planOf({ '1-sang': ['q'] }), planOf({ '2-sang': ['q', 'r'] }))).toEqual(['r']);
  });

  it('keeps additions to Chưa xếp and notes, not days my trip does not have', () => {
    expect(ticks(mine, { ...mine, unscheduled: ['e'] })).toEqual(['e']);
    expect(ticks(mine, planOf({ '1-sang': ['a', 'b'], '1-chieu': ['c'], '3-sang': ['e'] }, 3))).toEqual([]);
    expect(ticks(mine, setNote(mine, 'a', 'x'))).toEqual(['ghi:a']);
  });
});

describe('mergePlan', () => {
  it('applies only the ticked lines, keeping their order inside a slot', () => {
    expect(mergePlan(mine, theirs, new Set(['d']), ctx).slots['1-chieu']).toEqual(['c', 'd']);
    const all = mergePlan(mine, theirs, new Set(['c', 'd']), ctx);
    expect([all.slots['1-chieu'], all.slots['2-sang']]).toEqual([['d'], ['c']]);
    expect(mergePlan(mine, planOf({ '1-sang': ['d', 'a', 'b'] }), new Set(['d']), ctx).slots['1-sang']).toEqual(['d', 'a', 'b']);
    expect(mergePlan(mine, planOf({ '1-sang': ['a'] }), new Set(['b', 'c']), ctx).slots['1-sang']).toEqual(['a']);
    expect(mergePlan(mine, theirs, new Set(), ctx).slots).toEqual(mine.slots);
  });

  it('sends what does not fit to unscheduled', () => {
    const t = planOf({ '1-sang': ['a', 'b', 'big'], '1-chieu': ['c'] });
    const merged = mergePlan(mine, t, new Set(['big']), ctx);
    expect([merged.slots['1-sang'], merged.unscheduled]).toEqual([['a', 'b'], ['big']]);
  });

  it('offers their note on a place we both have as its own line, and takes no unticked note', () => {
    const t = setNote(setNote(mine, 'a', 'mang áo'), 'b', 'của bạn');
    const m = setNote(mine, 'b', 'của mình');
    expect(planDiff(m, t)).toEqual([{ kind: 'ghi', id: 'a', from: '1-sang', to: '1-sang', note: 'mang áo' }]);
    expect(mergePlan(m, t, new Set(), ctx).notes).toEqual({ b: 'của mình' });
    expect(mergePlan(m, t, new Set(['ghi:a']), ctx).notes).toEqual({ a: 'mang áo', b: 'của mình' });
    const moved = setNote(theirs, 'c', 'đi sớm');
    expect(mergePlan(mine, moved, new Set(['c']), ctx).notes).toEqual({});
  });

  it('gives a place that is both added and noted one line, and unticked copies nothing', () => {
    const m = { ...mine, unscheduled: ['d'] };
    const t = setNote(planOf({ '1-sang': ['a', 'b'], '1-chieu': ['c', 'd'] }), 'd', 'mang áo');
    expect(planDiff(m, t)).toEqual([{ kind: 'them', id: 'd', from: null, to: '1-chieu' }]);
    const none = mergePlan(m, t, new Set(), ctx);
    expect([none.notes, none.slots, none.unscheduled]).toEqual([{}, m.slots, ['d']]);
    expect(mergePlan(m, t, new Set(['d']), ctx).notes).toEqual({ d: 'mang áo' });
  });

  it('keeps my notes, brings theirs with an added place, and changes neither input', () => {
    const m = setNote(mine, 'a', 'của mình');
    const t = setNote(setNote(setNote(theirs, 'a', 'của bạn'), 'd', 'mang áo'), 'e', 'không có trong lịch');
    const copies = [structuredClone(m), structuredClone(t)];
    expect(mergePlan(m, t, new Set(['d']), ctx).notes).toEqual({ a: 'của mình', d: 'mang áo' });
    expect([m, t]).toEqual(copies);
  });
});
