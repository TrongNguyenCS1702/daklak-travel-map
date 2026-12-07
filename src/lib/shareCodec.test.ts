import { describe, it, expect } from 'vitest';
import { encodePlan, decodePlan } from './shareCodec';
import type { Plan } from './itinerary';

const plan: Plan = {
  v: 1, days: 2.5,
  slots: { '1-sang': ['yok-don-voi', 'ế-đặc-biệt'], '3-sang': ['ho-lak'] },
  unscheduled: ['dray-nur'],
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
  it('decodePlan returns null for v:2', () => {
    expect(decodePlan(b64({ v: 2, d: 2, s: {}, u: [] }), known)).toBeNull();
  });
  it('decodePlan drops unknown ids', () => {
    const p = decodePlan(encodePlan(plan), new Set(['ho-lak']))!;
    expect(p.slots['1-sang']).toEqual([]);
    expect(p.slots['3-sang']).toEqual(['ho-lak']);
    expect(p.unscheduled).toEqual([]);
  });
  it('code contains only URL-safe characters', () => {
    expect(encodePlan(plan)).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});
