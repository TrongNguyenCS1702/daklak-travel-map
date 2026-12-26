/** Câu "mở lúc H" trong file lịch phải đúng với giờ mở cửa của chính nơi đó, lịch nào cũng vậy. */
import { PLACES } from '../data/places';
import { buildPlan } from './buildPlan';
import { DEFAULT_PLANS } from './defaultPlans';
import { driveMinutes as drive } from './driveTime';
import { planToIcs } from './ics';
import { activeSlotKeys, addToSlot, movePlace, type Plan } from './itinerary';
import { openAt } from './openHours';

const ctx = { places: PLACES, drive, liked: new Set<string>() };
const byId = new Map(PLACES.map((p) => [p.id, p]));

/** Gợi ý, tự xếp và sửa tay; mỗi lịch thử giờ xuất phát 6:00 tới 9:00. */
function plans(): Plan[] {
  const base: Plan[] = [];
  for (const days of [2, 2.5, 3] as const) {
    for (const startDate of ['2027-01-16', '2027-01-18']) {
      base.push({ ...DEFAULT_PLANS[days], startDate });
      for (const pace of ['vua', 'day'] as const) base.push({ ...buildPlan({ days, tastes: [], pace, must: [], startDate }, ctx).plan, startDate });
    }
  }
  let s = 7;
  const rnd = (n: number) => (s = (s * 1103515245 + 12345) % 2147483648) % n;
  for (let n = 0; n < 40; n++) {
    let p: Plan = { ...DEFAULT_PLANS[([2, 2.5, 3] as const)[n % 3]], startDate: `2027-01-${10 + (n % 10)}` };
    for (let i = 0; i < 10; i++) {
      const keys = activeSlotKeys(p.days);
      const k = keys[rnd(keys.length)];
      const all = keys.flatMap((x) => p.slots[x] ?? []);
      p = rnd(2) ? addToSlot(p, PLACES[rnd(PLACES.length)].id, k) : movePlace(p, all[rnd(all.length)] ?? 'ho-lak', k, rnd(4));
    }
    base.push(p);
  }
  // Bảo tàng Cà phê (mở 7:00) đứng sau một điểm phải chờ mở.
  base.push({ ...addToSlot(addToSlot(DEFAULT_PLANS[2], 'bao-tang-dak-lak', '1-sang'), 'bao-tang-the-gioi-ca-phe', '1-sang'), startDate: '2027-01-16' });
  return base.flatMap((p) => [360, 420, 450, 540].map((at) => ({ ...p, dayStart: { 1: at, 2: at, 3: at } })));
}

it('never claims a place opens at a time it does not', () => {
  const wrong = new Set<string>();
  let said = 0;
  for (const plan of plans()) {
    const ics = planToIcs(plan, PLACES, drive, { now: new Date(0), siteUrl: 'http://x/' })!.replace(/\r\n /g, '');
    for (const event of ics.split('BEGIN:VEVENT').slice(1)) {
      const claim = /mở lúc (\d+):(\d\d)/.exec(event);
      if (!claim) continue;
      said++;
      const [, id, y, m, d] = /UID:(.+)-(\d{4})-(\d\d)-(\d\d)@/.exec(event)!;
      const min = Number(claim[1]) * 60 + Number(claim[2]);
      const weekday = new Date(Number(y), Number(m) - 1, Number(d)).getDay();
      const place = byId.get(id)!;
      if (openAt(place, weekday, min - 1).state !== 'dong' || openAt(place, weekday, min).state !== 'mo') wrong.add(`${id} ${claim[0]}`);
    }
  }
  expect([...wrong].slice(0, 8)).toEqual([]);
  expect(said).toBeGreaterThan(0);
}, 30_000); // hơn 200 lịch: máy bận có thể quá 5 giây mặc định
