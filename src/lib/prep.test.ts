// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import details from '../data/placeDetails.json';
import { PLACES } from '../data/places';
import { openAt, openDuring } from './openHours';
import { addToSlot, emptyPlan, removeFromPlan, type Plan } from './itinerary';
import {
  BACKUP_KEY,
  bookingTasks,
  closedVisits,
  emptyPrep,
  loadPrep,
  packingItems,
  PREP_KEY,
  readPrep,
  savePrep,
  type PrepState,
} from './prep';

const planWith = (...ids: string[]): Plan => ids.reduce((p, id) => addToSlot(p, id, '1-sang'), emptyPlan(2.5));
const ids = (list: { id: string }[]) => list.map((x) => x.id);

beforeEach(() => localStorage.clear());

describe('tasks from the plan', () => {
  it('always lists transport and room', () => {
    expect(ids(bookingTasks(emptyPlan(2)))).toEqual(['dat:ve-may-bay-hoac-xe-khach', 'dat:o-to-hoac-xe-may-thue', 'dat:phong-nghi']);
  });

  it('adds the places that need a call or a booking, only while planned', () => {
    const plan = planWith('yok-don-voi', 'ho-lak', 'ca-te-quan', 'dray-nur', 'ako-dhong');
    expect(ids(bookingTasks(plan)).slice(0, 3)).toEqual(['dat:yok-don-voi', 'dat:ho-lak', 'dat:ca-te-quan']);
    expect(bookingTasks(plan)).toHaveLength(6);
    expect(ids(bookingTasks(removeFromPlan(plan, 'yok-don-voi')))).not.toContain('dat:yok-don-voi');
    expect(ids(bookingTasks(plan))).toContain('dat:yok-don-voi');
  });

  it('keeps the sourced phone and says which day', () => {
    const [yok] = bookingTasks({ ...planWith('yok-don-voi'), startDate: '2027-01-16' });
    expect(yok.detail).toContain('Ngày 1, thứ Bảy 16/1, sáng');
    expect(yok.detail).toContain('0961 382 323');
    expect(bookingTasks(planWith('ca-te-quan'))[0].detail).toContain('0899 374 360');
    expect(bookingTasks({ ...emptyPlan(2), unscheduled: ['aeroco-farm'] })[0].detail).toContain('Chưa xếp buổi');
  });

  it('packs for the places in the plan', () => {
    const bare = packingItems(emptyPlan(2)).map((x) => x.title);
    expect(bare).toContain('CCCD');
    expect(bare).not.toContain('Giày bám tốt');
    const shoes = packingItems(planWith('dray-nur')).find((x) => x.title === 'Giày bám tốt')!;
    expect(shoes.detail).toContain('Thác Dray Nur');
    expect(new Set(ids(packingItems(planWith('dray-nur')))).size).toBe(packingItems(planWith('dray-nur')).length);
  });
});

describe('closing days', () => {
  it('warns about a Monday visit to the museum and the prison', () => {
    const plan = { ...planWith('bao-tang-dak-lak', 'nha-day-buon-ma-thuot'), startDate: '2027-01-18' };
    expect(closedVisits(plan).map((v) => [v.placeId, v.day, v.label])).toEqual([
      ['bao-tang-dak-lak', 1, 'Ngày 1, thứ Hai 18/1'],
      ['nha-day-buon-ma-thuot', 1, 'Ngày 1, thứ Hai 18/1'],
    ]);
    expect(closedVisits({ ...plan, startDate: '2027-01-19' })).toEqual([]);
    expect(closedVisits({ ...plan, startDate: undefined })).toEqual([]);
  });

  it('takes the closing day from the opening hours of the two museums', () => {
    const source = 'https://daklakmuseum.vn/ho-tro-khach-tham-quan/bai-viet/thoi-gian-mo-cua';
    for (const id of ['bao-tang-dak-lak', 'nha-day-buon-ma-thuot']) {
      const place = PLACES.find((p) => p.id === id)!;
      expect(place.hours).toMatch(/thứ Hai nghỉ|Thứ Ba-Chủ nhật/);
      expect(details[id as keyof typeof details].sources).toContain(source);
      expect([0, 1, 2, 3, 4, 5, 6].filter((d) => openAt(place, d, 720).state === 'dong' && !place.open!.some((o) => o.days!.includes(d)))).toEqual([1]);
    }
    expect(openDuring(PLACES.find((p) => p.id === 'bao-tang-dak-lak')!, 6, 960, 990)).toBe(false);
    expect(openDuring(PLACES.find((p) => p.id === 'bao-tang-dak-lak')!, 5, 960, 990)).toBe(true);
    // Điểm nào ghi ngày nghỉ bằng chữ thì cũng phải có dạng máy đọc được.
    for (const p of PLACES.filter((p) => /nghỉ|Thứ Ba-/.test(p.hours ?? ''))) expect(p.open, p.id).toBeDefined();
  });
});

describe('storage', () => {
  const state: PrepState = {
    v: 1,
    done: ['dat:phong-nghi'],
    items: [{ id: 'm1', list: 'mang', text: 'Máy ảnh' }],
    rows: [{ id: 'r1', name: 'Xe', amount: 600000, per: 'chia' }],
  };

  it('saves and reads back', () => {
    savePrep(state);
    expect(loadPrep()).toEqual(state);
  });

  it('keeps a corrupt value under the backup key', () => {
    for (const bad of ['{', '[]', '{"v":2}', '"x"', `{"v":1,"done":"${'a'.repeat(300_000)}"}`]) {
      localStorage.clear();
      localStorage.setItem(PREP_KEY, bad);
      expect(loadPrep()).toEqual(emptyPrep());
      expect(localStorage.getItem(BACKUP_KEY)).toBe(bad);
    }
  });

  it('drops wrong entries, cuts long text and ignores __proto__', () => {
    const raw = `{"v":1,"done":["ok",5,"__proto__","ok"],"__proto__":{"x":1},
      "items":[{"id":"m1","list":"mang","text":"${'a'.repeat(500)}","__proto__":{"y":1}},{"id":"m2","list":"khac","text":"x"},{"id":"__proto__","list":"mang","text":"x"},{"id":"m3","list":"dat","text":7},null],
      "rows":[{"id":"r1","name":"Xe","amount":"600","per":"chia"},{"id":"r2","name":"Vé","amount":-1,"per":"moi","goiY":"yok-don-ve"}]}`;
    localStorage.setItem(PREP_KEY, raw);
    const read = loadPrep();
    expect(read.done).toEqual(['ok']);
    expect(read.items).toHaveLength(1);
    expect(read.items[0].text).toHaveLength(120);
    expect(Object.keys(read.items[0])).toEqual(['id', 'list', 'text']);
    expect(read.rows).toEqual([
      { id: 'r1', name: 'Xe', amount: null, per: 'chia' },
      { id: 'r2', name: 'Vé', amount: null, per: 'moi', goiY: 'yok-don-ve' },
    ]);
    expect(({} as Record<string, unknown>).x).toBeUndefined();
    expect(localStorage.getItem(BACKUP_KEY)).toBe(raw);
  });

  it('does not call a clean value damaged', () => {
    savePrep(state);
    expect(readPrep(localStorage.getItem(PREP_KEY)!).damaged).toBe(false);
    expect(localStorage.getItem(BACKUP_KEY)).toBeNull();
  });

  it('keeps the automatic flag only on a suggested row', () => {
    const rows = [
      { id: 'r1', name: 'Tour', amount: 1500000, per: 'chia', goiY: 'yok-don-tour', auto: true },
      { id: 'r2', name: 'Xe', amount: 1, per: 'chia', auto: true },
    ];
    const read = readPrep(JSON.stringify({ v: 1, done: [], items: [], rows }));
    expect(read.state.rows[0].auto).toBe(true);
    expect(read.state.rows[1]).not.toHaveProperty('auto');
  });

  it('never overwrites a damaged value before its backup is written', () => {
    const raw = '{"v":1,"done":["ok",5],"items":[],"rows":[]}';
    localStorage.setItem(PREP_KEY, raw);
    const real = Storage.prototype.setItem;
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === BACKUP_KEY) throw new Error('full');
      real.call(this, key, value);
    });
    const salvaged = loadPrep();
    expect(salvaged.done).toEqual(['ok']);
    savePrep({ ...salvaged, done: ['ok', 'b'] });
    expect(localStorage.getItem(PREP_KEY)).toBe(raw);
    expect(loadPrep().done).toEqual(['ok', 'b']);
    set.mockRestore();
    savePrep({ ...salvaged, done: ['c'] });
    expect(localStorage.getItem(BACKUP_KEY)).toBe(raw);
    expect(loadPrep().done).toEqual(['c']);
  });

  it('keeps the session when storage is blocked', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    savePrep(state);
    expect(loadPrep()).toEqual(state);
    set.mockRestore();
    get.mockRestore();
  });
});

describe('stored range rows', () => {
  const read = (rows: unknown[]) => readPrep(JSON.stringify({ v: 1, done: [], items: [], rows }));

  it('loads rows of the earlier version untouched', () => {
    const rows = [{ id: 'r1', name: 'Thuê ô tô tự lái (1 ngày)', amount: null, per: 'chia', goiY: 'thue-o-to' }];
    expect(read(rows)).toEqual({ state: { v: 1, done: [], items: [], rows }, damaged: false });
  });

  it('keeps the number of days, in whatever order it was written', () => {
    const out = read([{ id: 'r1', name: 'Xe', amount: 1, per: 'chia', goiY: 'thue-o-to', times: 2, donVi: true }]);
    expect(out.state.rows[0]).toMatchObject({ times: 2, donVi: true });
    expect(out.damaged).toBe(false);
  });

  it('drops a number of days it cannot use', () => {
    for (const times of [0, 15, 1.5, '2']) {
      expect(read([{ id: 'r1', name: 'Xe', amount: null, per: 'chia', goiY: 'thue-o-to', times }]).state.rows[0]).not.toHaveProperty('times');
    }
  });
});

describe('phone numbers alone', () => {
  it('do not turn a place into a booking task', () => {
    expect(ids(bookingTasks(planWith('bao-tang-dak-lak', 'lang-ca-phe-trung-nguyen')))).toHaveLength(3);
  });
});
