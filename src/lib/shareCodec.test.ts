import { describe, it, expect } from 'vitest';
import { encodePlan, decodePlan } from './shareCodec';
import { emptyPlan, type Plan } from './itinerary';

const plan: Plan = {
  ...emptyPlan(2.5),
  slots: { ...emptyPlan(2.5).slots, '1-sang': ['yok-don-voi', 'ế-đặc-biệt'], '3-sang': ['ho-lak', 'c_1'] },
  unscheduled: ['dray-nur'],
  custom: { c_1: { title: 'Trả xe máy', durationMin: 30 } },
  notes: { 'ho-lak': 'Đặt thuyền trước', c_1: 'Trước 17h' },
  startDate: '2027-01-15',
  people: 2,
  dayStart: { 1: 420, 3: 540 },
};
const known = new Set(['yok-don-voi', 'ế-đặc-biệt', 'ho-lak', 'dray-nur']);
const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

describe('shareCodec', () => {
  it('encode/decode roundtrip', () => {
    expect(decodePlan(encodePlan(plan), known)).toEqual(plan);
  });
  it('decodePlan returns null for random string', () => {
    expect(decodePlan('!!!not-a-plan%%%', known)).toBeNull();
    expect(decodePlan('abcdef', known)).toBeNull();
    expect(decodePlan('', known)).toBeNull();
  });
  it('reads a link made before v2', () => {
    const code = b64({ v: 1, d: 2, s: { '1-sang': ['ho-lak'] }, u: ['dray-nur'] });
    const p = decodePlan(code, known)!;
    expect(p.v).toBe(2);
    expect(p.slots['1-sang']).toEqual(['ho-lak']);
    expect(p.unscheduled).toEqual(['dray-nur']);
    expect(p.custom).toEqual({});
  });
  it('returns null for an unknown version or a broken shape', () => {
    expect(decodePlan(b64({ v: 3, d: 2, s: {}, u: [] }), known)).toBeNull();
    expect(decodePlan(b64({ v: 2, d: 9, s: {}, u: [] }), known)).toBeNull();
    expect(decodePlan(b64({ v: 2, d: 2, s: 'x', u: [] }), known)).toBeNull();
  });
  it('decodePlan drops unknown ids', () => {
    const p = decodePlan(encodePlan(plan), new Set(['ho-lak']))!;
    expect(p.slots['1-sang']).toEqual([]);
    expect(p.slots['3-sang']).toEqual(['ho-lak', 'c_1']);
    expect(p.unscheduled).toEqual([]);
  });
  it('code contains only URL-safe characters', () => {
    expect(encodePlan(plan)).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe('shareCodec with hostile keys', () => {
  it('ignores __proto__ in own items and notes of a link', () => {
    const json =
      '{"v":2,"d":2,"s":{"1-sang":["__proto__","c_1"]},"c":{"__proto__":{"title":"x","durationMin":30},"c_1":{"title":"ok","durationMin":30}},"n":{"__proto__":"x","hasOwnProperty":"x"}}';
    const out = decodePlan(btoa(json).replace(/=+$/, ''), new Set())!;
    expect(Object.keys(out.custom)).toEqual(['c_1']);
    expect(Object.getPrototypeOf(out.custom)).toBe(Object.prototype);
    expect(out.slots['1-sang']).toEqual(['c_1']);
    expect(Object.keys(out.notes)).toEqual([]);
    expect(Object.getPrototypeOf(out.notes)).toBe(Object.prototype);
  });
});
