/** Ngủ ở đâu thì ngày đó kết thúc ở đó, sáng sau đi từ đó: mọi chỗ tính giờ phải nói giống nhau. */
import { PLACES } from '../data/places';
import { dayLegs } from '../map/routes';
import { daySummary } from './daySummary';
import { cachedDayView } from './dayViewCache';
import { driveMinutes as drive } from './driveTime';
import { planToIcs } from './ics';
import { addCustom, dayEnds, emptyPlan, slotLoad, slotRoute, type Plan } from './itinerary';
import { dayRouteUrl, directionsUrl } from './mapsLink';
import { mealsNear } from './suggest';
import { planStops } from './planStops';
import { printData } from './printPlan';
import { reorderDay } from './optimize';
import { previewState } from './today';
import { fmtClock, slotTimeline } from './timeline';

const ctx = { places: PLACES, drive };
const CAMP = 'lak-tented-camp';
const TOWN = 'ks-dam-san';
const place = (id: string) => PLACES.find((p) => p.id === id)!;
const plan = (slots: Plan['slots'], days: Plan['days'] = 3): Plan => ({
  ...emptyPlan(days),
  slots: { ...emptyPlan(days).slots, ...slots },
  startDate: '2027-01-16',
});
const lak = plan({ '1-chieu': ['ho-lak'], '1-toi': [CAMP], '2-sang': ['buon-jun', 'dray-nur'] });
const legs = (p: Plan) => dayLegs(planStops(p), PLACES).map((l) => `${l.day} ${l.from}>${l.to}`);

describe('dayEnds', () => {
  it('starts and ends in town when nobody sleeps elsewhere', () => {
    const p = plan({ '1-sang': ['dray-nur'], '2-sang': ['ho-lak'] });
    expect(dayEnds(p, 1, PLACES)).toEqual({ from: 'bmt', to: 'bmt' });
    expect(dayEnds(p, 2, PLACES)).toEqual({ from: 'bmt', to: 'bmt' });
  });

  it('ends at the lodging and starts the next day there, custom items aside', () => {
    expect(dayEnds(lak, 1, PLACES)).toEqual({ from: 'bmt', to: CAMP });
    expect(dayEnds(lak, 2, PLACES)).toEqual({ from: CAMP, to: 'bmt' });
    const own = addCustom(lak, '1-toi', { title: 'Ăn tối ở trại', durationMin: 60 });
    expect(dayEnds(own, 1, PLACES).to).toBe(CAMP);
  });

  it('keeps the night when the next day is empty', () => {
    const p = plan({ '1-toi': [CAMP], '3-sang': ['buon-jun'] });
    expect(dayEnds(p, 2, PLACES)).toEqual({ from: CAMP, to: CAMP });
    expect(dayEnds(p, 3, PLACES).from).toBe(CAMP);
    expect(slotLoad(p, '2-sang', PLACES, drive).legs).toEqual([]);
  });

  it('comes back to a lodging checked into in the afternoon, after dinner elsewhere', () => {
    const p = plan({ '1-chieu': [CAMP], '1-toi': ['y-lak-restaurant'], '2-sang': ['buon-jun'] });
    expect(dayEnds(p, 1, PLACES).to).toBe(CAMP);
    expect(slotLoad(p, '1-toi', PLACES, drive).home).toEqual({ from: 'y-lak-restaurant', to: CAMP, minutes: drive('y-lak-restaurant', CAMP) });
    expect(legs(p)).toContain(`1 y-lak-restaurant>${CAMP}`);
    expect(legs(p)).toContain(`2 ${CAMP}>buon-jun`);
  });

  it('does not count a morning lodging stop with sights after it', () => {
    const p = plan({ '1-sang': [TOWN, 'dray-nur'] });
    expect(dayEnds(p, 1, PLACES).to).toBe('bmt');
  });
});

describe('giờ và phút lái theo chỗ ngủ', () => {
  it('has no leg home from the camp and drives from it the next morning', () => {
    expect(slotLoad(lak, '1-toi', PLACES, drive).home).toBeUndefined();
    expect(slotRoute(lak, '2-sang', PLACES, drive).stops[0].driveMin).toBe(drive(CAMP, 'buon-jun'));
    const day1 = daySummary(lak, 1, ctx);
    expect(day1.driveMin).toBe(drive('bmt', 'ho-lak') + drive('ho-lak', CAMP));
    expect(day1.endMin).toBe(slotTimeline(lak, '1-toi', PLACES, drive)[0].leaveMin);
    expect(previewState(lak, 2, ctx).leaveByMin).toBe(slotTimeline(lak, '2-sang', PLACES, drive)[0].startMin - drive(CAMP, 'buon-jun'));
    expect(previewState(lak, 1, ctx).tomorrow!.leaveMin).toBe(previewState(lak, 2, ctx).leaveByMin);
  });

  it('drives exactly to a hotel in town, and the next day from it', () => {
    const p = plan({ '1-sang': ['dray-nur'], '1-toi': [TOWN], '2-sang': ['ho-lak'] });
    expect(daySummary(p, 1, ctx).driveMin).toBe(drive('bmt', 'dray-nur') + drive('dray-nur', TOWN));
    expect(slotRoute(p, '2-sang', PLACES, drive).stops[0].driveMin).toBe(drive(TOWN, 'ho-lak'));
  });

  it('print says where each day starts and ends', () => {
    const data = printData(lak, PLACES, 'http://x/', drive);
    expect(data.days[0].back).toBe(`Nghỉ đêm ở ${place(CAMP).name}.`);
    expect(data.days[1].items[0].drive).toContain(`từ ${place(CAMP).name}`);
    expect(data.days[1].back).toContain('Về Buôn Ma Thuột');
  });

  it('calendar, board and today give the same times after a night out', () => {
    const t = slotTimeline(lak, '2-sang', PLACES, drive)[0];
    const clock = fmtClock(t.startMin).padStart(5, '0').replace(':', '');
    const ics = planToIcs(lak, PLACES, drive, { now: new Date(0), siteUrl: 'http://x/' })!;
    expect(ics).toContain(`DTSTART;TZID=Asia/Ho_Chi_Minh:20270117T${clock}00`);
    expect(previewState(lak, 2, ctx).stops[0].startMin).toBe(t.startMin);
  });

  it('the map draws the same ends', () => {
    expect(legs(lak)).toEqual([
      '1 bmt>ho-lak', `1 ho-lak>${CAMP}`, `2 ${CAMP}>buon-jun`, '2 buon-jun>dray-nur', '2 dray-nur>bmt',
    ]);
  });

  it('reorders and suggests from where you wake up', () => {
    const p = plan({ '1-toi': [CAMP], '2-sang': ['dray-nur', 'buon-jun'] });
    expect(reorderDay(p, 2, ctx)!.plan.slots['2-sang']).toEqual(['buon-jun', 'dray-nur']);
    const near = mealsNear(p, '2-trua', ctx);
    expect(near[0].driveMin).toBe(drive('buon-jun', near[0].placeId));
    const first = mealsNear(plan({ '1-toi': [CAMP] }), '2-trua', ctx)[0];
    expect(first.driveMin).toBe(drive(CAMP, first.placeId));
  });

  it('a change to last night changes the cached next day', () => {
    const before = cachedDayView(lak, 2, ctx).summary.driveMin;
    const moved = { ...lak, slots: { ...lak.slots, '1-toi': [] } };
    expect(cachedDayView(moved, 2, ctx).summary.driveMin).not.toBe(before);
  });

  it('opens Google Maps from and to the right places', () => {
    const url = dayRouteUrl([place('ho-lak'), place(CAMP)], undefined, place(CAMP)).url;
    const camp = directionsUrl(place(CAMP)).match(/destination=([^&]+)/)![1];
    expect(url).toContain(`destination=${camp}&`);
    expect(url.split('waypoints=')[1]).not.toContain(camp.replace(',', '%2C'));
    expect(dayRouteUrl([place('buon-jun')], place(CAMP)).url).toContain(`origin=${camp}&`);
  });
});
