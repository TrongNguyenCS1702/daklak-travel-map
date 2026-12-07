import type { Plan, DayLength, SlotKey } from './itinerary';

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(code: string): string {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function encodePlan(plan: Plan): string {
  const slots: Record<string, string[]> = {};
  for (const [k, list] of Object.entries(plan.slots)) if (list && list.length) slots[k] = list;
  return toBase64Url(JSON.stringify({ v: 1, d: plan.days, s: slots, u: plan.unscheduled }));
}

export function decodePlan(code: string, knownIds: Set<string>): Plan | null {
  try {
    const o = JSON.parse(fromBase64Url(code));
    if (!o || typeof o !== 'object' || o.v !== 1) return null;
    if (o.d !== 2 && o.d !== 2.5 && o.d !== 3) return null;
    const keep = (l: unknown): string[] =>
      Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string' && knownIds.has(x)) : [];
    const slots: Partial<Record<SlotKey, string[]>> = {};
    const s = o.s && typeof o.s === 'object' ? o.s : {};
    for (const k of Object.keys(s)) {
      if (/^[123]-(sang|chieu|toi)$/.test(k)) slots[k as SlotKey] = keep(s[k]);
    }
    return { v: 1, days: o.d as DayLength, slots, unscheduled: keep(o.u) };
  } catch {
    return null;
  }
}
