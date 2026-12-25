import { upgradePlan, type Plan } from './itinerary';

export function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(code: string): string {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

const filled = (o: object) => (Object.keys(o).length ? o : undefined);

/** Khoá viết tắt cho link ngắn; phần trống được bỏ đi. */
export function encodePlan(plan: Plan): string {
  const slots: Record<string, string[]> = {};
  for (const [k, list] of Object.entries(plan.slots)) if (list && list.length) slots[k] = list;
  return toBase64Url(
    JSON.stringify({
      v: 2,
      d: plan.days,
      s: slots,
      u: plan.unscheduled,
      c: filled(plan.custom),
      n: filled(plan.notes),
      sd: plan.startDate,
      p: plan.people,
      ds: filled(plan.dayStart ?? {}),
    }),
  );
}

/** Đọc cả link v1 lẫn v2. */
export function decodePlan(code: string, knownIds: Set<string>): Plan | null {
  try {
    const o = JSON.parse(fromBase64Url(code));
    if (!o || typeof o !== 'object') return null;
    return upgradePlan(
      {
        v: o.v,
        days: o.d,
        slots: o.s ?? {},
        unscheduled: o.u ?? [],
        custom: o.c,
        notes: o.n,
        startDate: o.sd,
        people: o.p,
        dayStart: o.ds,
      },
      knownIds,
    );
  } catch {
    return null;
  }
}
