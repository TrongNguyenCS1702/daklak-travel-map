import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { PLACES, VISIBLE_PLACES } from '../data/places';
import type { Place } from '../data/types';
import { driveMinutes } from './driveTime';
import { DEFAULT_PLANS } from './defaultPlans';
import { activeSlotKeys, upgradePlan, type Plan } from './itinerary';
import { slotLoad, slotTimeline } from './timeline';
import { BMT_ORIGIN } from '../data/types';
import { WITH_ALL_PHOTOS } from '../data/allPhotos';

const byId = new Map(PLACES.map((p) => [p.id, p]));
const plans = Object.values(DEFAULT_PLANS);
const stopsOf = (plan: Plan, day: number, slots: string[]): Place[] =>
  activeSlotKeys(plan.days)
    .filter((k) => k.startsWith(`${day}-`) && slots.includes(k.split('-')[1]))
    .flatMap((k) => plan.slots[k] ?? [])
    .map((id) => byId.get(id)!);
const daysOf = (plan: Plan) => [...new Set(activeSlotKeys(plan.days).map((k) => Number(k[0])))];

describe('real data: suggested plans', () => {
  it('use each place once, and only places that are verified, shown and well located', () => {
    for (const plan of plans) {
      const ids = activeSlotKeys(plan.days).flatMap((k) => plan.slots[k] ?? []);
      expect(new Set(ids).size, `${plan.days}`).toBe(ids.length);
      for (const id of ids) {
        const p = byId.get(id);
        expect(p, id).toBeDefined();
        expect(p!.unverified, id).toBeUndefined();
        expect(p!.hidden, id).toBeUndefined();
        expect(p!.coordPrecision, id).not.toBe('xa');
      }
    }
  });

  it('fill every active slot without overloading any', () => {
    for (const plan of plans) {
      for (const key of activeSlotKeys(plan.days)) {
        expect(plan.slots[key]?.length, `${plan.days} ${key}`).toBeGreaterThan(0);
        const load = slotLoad(plan, key, PLACES, driveMinutes);
        expect(load.overloaded, `${plan.days} ${key} ${load.usedMin}/${load.capacityMin}`).toBe(false);
      }
    }
  });

  it('do not go back to an area already left during the day', () => {
    for (const plan of plans) {
      for (const day of daysOf(plan)) {
        const areas = stopsOf(plan, day, ['sang', 'chieu']).map((p) => p.cluster);
        const visited = areas.filter((c, i) => c !== areas[i - 1]);
        expect(new Set(visited).size, `${plan.days} day ${day}: ${visited}`).toBe(visited.length);
        // Buổi tối về phố.
        for (const p of stopsOf(plan, day, ['toi'])) {
          expect(['trung-tam', 'ven-bmt'], `${plan.days} day ${day} ${p.id}`).toContain(p.cluster);
        }
      }
    }
  });

  it('eat or drink at verified places in the evening, once at Arul House or on Nguyễn Khuyến', () => {
    for (const plan of plans) {
      const evenings = daysOf(plan).flatMap((d) => stopsOf(plan, d, ['toi']));
      for (const p of evenings) expect(['an-uong', 'ca-phe'], p.id).toContain(p.category);
      expect(
        evenings.some((p) => p.id === 'arul-coffee' || p.address?.includes('Nguyễn Khuyến')),
        `${plan.days}`,
      ).toBe(true);
    }
  });

  it('warn about Monday closing next to every museum stop', () => {
    for (const plan of plans) {
      for (const id of ['bao-tang-dak-lak', 'nha-day-buon-ma-thuot']) {
        const used = activeSlotKeys(plan.days).some((k) => plan.slots[k]?.includes(id));
        if (used) expect(plan.notes[id], `${plan.days} ${id}`).toMatch(/thứ Hai/);
      }
    }
    expect(byId.get('bao-tang-dak-lak')!.hours).toMatch(/thứ Hai nghỉ/);
  });

  it('survive being saved and read back unchanged', () => {
    const known = new Set(PLACES.map((p) => p.id));
    for (const plan of plans) expect(upgradePlan(plan, known)).toEqual(plan);
  });
});

describe('real data: suggested days', () => {
  const km = (a: [number, number], b: [number, number]) =>
    Math.hypot((a[0] - b[0]) * 108.5, (a[1] - b[1]) * 111);
  const orders = <T>(list: T[]): T[][] =>
    list.length < 2 ? [list] : list.flatMap((x, i) => orders(list.filter((_, j) => j !== i)).map((r) => [x, ...r]));

  it('visit the daytime places in an order close to the shortest one on the map', () => {
    for (const plan of plans) {
      for (const day of daysOf(plan)) {
        const stops = stopsOf(plan, day, ['sang', 'chieu']);
        const end = stopsOf(plan, day, ['toi'])[0]?.lngLat ?? BMT_ORIGIN.lngLat;
        const length = (order: Place[]) =>
          [BMT_ORIGIN.lngLat, ...order.map((p) => p.lngLat), end].reduce((n, at, i, all) => n + (i ? km(all[i - 1], at) : 0), 0);
        const best = Math.min(...orders(stops).map(length));
        // Chừa 15% vì hồ Ea Kao phải đi cuối để kịp hoàng hôn, dù đi trước thì ngắn hơn một chút.
        expect(length(stops) / best, `${plan.days} day ${day}`).toBeLessThan(1.15);
      }
    }
  });

  it('reach the Yok Đôn morning tour before 8:00', () => {
    for (const plan of plans) {
      expect(plan.dayStart).toEqual({ 1: 420 });
      expect(slotTimeline(plan, '1-sang', PLACES, driveMinutes)[0]).toMatchObject({ id: 'yok-don-voi' });
      expect(slotTimeline(plan, '1-sang', PLACES, driveMinutes)[0].arriveMin).toBeLessThan(480);
      expect(plan.notes['yok-don-voi']).toBeUndefined();
    }
  });

  it('arrive at places with known hours while they are open', () => {
    const open: Record<string, [number, number]> = {
      'bao-tang-dak-lak': [480, 1020],
      'bao-tang-the-gioi-ca-phe': [420, 1080],
      'dray-nur': [360, 1080],
      'cau-treo-buon-don': [420, 1020],
      'arul-coffee': [390, 1290],
      'bun-do-thu': [360, 1410],
    };
    for (const plan of plans) {
      for (const key of activeSlotKeys(plan.days)) {
        for (const e of slotTimeline(plan, key, PLACES, driveMinutes)) {
          if (!open[e.id]) continue;
          expect(e.arriveMin, `${plan.days} ${e.id} arrive`).toBeGreaterThanOrEqual(open[e.id][0]);
          expect(e.leaveMin, `${plan.days} ${e.id} leave`).toBeLessThanOrEqual(open[e.id][1]);
        }
      }
    }
  });
});

describe('real data: places', () => {
  const where = (f: (p: Place) => unknown) => PLACES.filter(f).map((p) => p.id).sort();

  it('flags unverified, hidden and roughly located places', () => {
    expect(where((p) => p.unverified)).toEqual(['com-camp', 'gia-long', 'kbin-camp']);
    expect(where((p) => p.hidden)).toEqual(['cho-dem-bmt', 'gia-long']);
    expect(where((p) => p.coordPrecision === 'xa')).toEqual([
      'am-thuc-mai-las',
      'ben-nuoc-kli-a',
      'buon-tong-ju',
      'chu-yang-lak',
      'com-camp',
      'dien-gio-ea-nam',
      'gom-yang-tao',
      'mo-vua-voi',
      'nha-san-co-vua-voi',
      'vuon-troh-bu',
    ]);
    expect(where((p) => p.coordPrecision === 'duong')).toEqual([
      'banh-canh-co-lien',
      'banh-mi-thanh-co',
      'banh-trang-themmm',
      'beo-che-to',
      'bun-bo-o-bich',
      'bun-chia-ba-mo',
      'bun-chia-co-chua',
      'bun-do-101-le-hong-phong',
      'bun-do-co-thuy',
      'bun-do-hong',
      'cham-coffee',
      'choco-di-azzan',
      'di-oi-2',
      'dohoho-cafe',
      'doi-ca-phe',
      'doi-thong-19-5',
      'don-ganh-homestay',
      'duong-ton-duc-thang',
      'house-of-lens',
      'kbin-camp',
      'klei-cafe',
      'kpan-house',
      'ks-buon-ma-thuot',
      'lak-leo',
      'lak-resort',
      'lucie-2nd',
      'ma-thien',
      'me-garden',
      'mnga-tang-bi',
      'nha-day-buon-ma-thuot',
      'nha-hang-san-si',
      'oc-beo-buon-me',
      'pho-kho-99',
      'quan-le-na',
      'quan-son-phuong',
      'serepok-essence',
      'suoi-ong',
      'thai-tri-ho-lak',
      'the-canopy-coffee',
      'tiem-nuong-doc-hoang-hon',
      'zan-homestay',
    ]);
  });

  it('keeps hidden places readable but out of VISIBLE_PLACES', () => {
    expect(byId.get('cho-dem-bmt')!.name).toBeTruthy();
    expect(VISIBLE_PLACES).toEqual(PLACES.filter((p) => !p.hidden));
  });

  it('has the newly verified eating and coffee places', () => {
    const added = ['bun-do-thu', 'banh-uot-ban-me', 'bun-chia-co-cuc', 'ga-nuong-linh', 'soul-roastery', 'arul-coffee', 'aeroco-farm'];
    for (const id of added) expect(byId.has(id), id).toBe(true);
    expect(byId.get('arul-coffee')!.name).toBe('Arul House');
    expect(byId.get('aeroco-farm')!.name).toContain('Aeroco');
    expect(byId.get('soul-roastery')!.hours).toBe('07:00–18:00');
  });

  it('promises no bridge at Dray Nur and leaves out prices nobody confirmed', () => {
    const dray = byId.get('dray-nur')!;
    expect(dray.why).not.toMatch(/cầu/i);
    expect(dray.tips.join(' ')).toMatch(/cầu treo.*cuốn/i);
    // Giá thuyền đã được kiểm lại ngày 26/12/2026.
    expect(byId.get('ho-lak')!.ticket).toMatch(/150\.000đ/);
    expect(byId.get('mo-vua-voi')!.ticket).toBeUndefined();
    expect(byId.get('com-camp')!.hours).toBeUndefined();
    expect(byId.get('cau-treo-buon-don')!.tips.join(' ')).toMatch(/Mộ Vua Voi/);
  });

  it('leads with the boat and waterfall photos and describes the bamboo bridge', () => {
    expect(byId.get('ho-lak')!.photos[0].src).toBe('photos/ho-lak-2.webp');
    expect(byId.get('dray-nur')!.photos[0].src).toBe('photos/dray-nur-2.webp');
    expect(byId.get('cau-treo-buon-don')!.photos[0].alt).toMatch(/cầu tre/i);
    expect(WITH_ALL_PHOTOS.find((p) => p.id === 'mo-vua-voi')!.photos.at(-1)!.alt).toMatch(/Ama Kông/);
  });

  it('keeps the full Arul address and drops the unconfirmed grill phone', () => {
    expect(byId.get('arul-coffee')!.address).toContain('(nối dài)');
    // Số đã được kiểm lại ngày 25/12/2026.
    expect(byId.get('ga-nuong-linh')!.phone).toBe('0932 514 226');
    expect(byId.get('ga-nuong-linh')!.tips.join(' ')).not.toMatch(/\d{4} \d{3}/);
    expect(byId.get('antenna-glamping')!.tips.join(' ')).not.toMatch(/gọi/i);
  });

  it('points at photo files that exist', () => {
    for (const p of WITH_ALL_PHOTOS) for (const ph of p.photos) expect(existsSync(`public/${ph.src}`), ph.src).toBe(true);
  });
});

describe('fixed start times', () => {
  it('only the Yok Đôn tour has one, taken from its opening hours', () => {
    const fixed = PLACES.filter((p) => p.startsAt !== undefined);
    expect(fixed.map((p) => [p.id, p.startsAt])).toEqual([['yok-don-voi', '08:00']]);
    expect(fixed[0].hours).toContain('08:00–11:00');
  });
});
