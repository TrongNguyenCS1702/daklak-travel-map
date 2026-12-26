import { describe, expect, it } from 'vitest';
import { PLACES } from '../data/places';
import { addToSlot, emptyPlan, setDayStart, type Plan } from './itinerary';
import { shareLink } from './planLink';
import { printData } from './printPlan';
import { decodePlan } from './shareCodec';

const BASE = 'https://example.test/app/';
const drive = (a: string, b: string) => (a === b ? 0 : 20);
const byId = new Map(PLACES.map((p) => [p.id, p]));
const known = new Set(byId.keys());

const plan: Plan = {
  ...emptyPlan(2.5),
  startDate: '2027-01-16',
  people: 3,
  custom: { c_1: { title: 'Ăn trưa nhà cô', durationMin: 60 } },
  notes: { 'ho-lak': 'Mang áo khoác', c_1: 'Nhắc cô trước' },
  unscheduled: ['dray-nur'],
};
plan.slots['1-sang'] = ['ho-lak', 'c_1'];
plan.slots['1-chieu'] = ['yok-don-voi'];

const data = () => printData(plan, PLACES, BASE, drive);

describe('share link', () => {
  it('opens to the same plan', () => {
    const link = shareLink(BASE, plan);
    expect(link.startsWith(`${BASE}#p=`)).toBe(true);
    expect(decodePlan(link.split('#p=')[1], known)?.slots['1-sang']).toHaveLength(2);
    expect(data().link).toBe(link);
  });
});

describe('print data', () => {
  it('has the title, dates and people', () => {
    expect(data().title).toBe('Lịch trình Đắk Lắk, 2,5 ngày');
    expect(data().dates).toBe('16/1/2027 đến 18/1/2027');
    expect(data().people).toBe(3);
    expect(data().days.map((d) => d.label)).toEqual(['Ngày 1, thứ Bảy 16/1', 'Ngày 2, Chủ nhật 17/1', 'Ngày 3, thứ Hai 18/1']);
  });

  it('leaves dates out and assumes two people when not chosen', () => {
    const d = printData(emptyPlan(2), PLACES, BASE, drive);
    expect(d.dates).toBeUndefined();
    expect(d.people).toBe(2);
    expect(d.days.map((x) => x.label)).toEqual(['Ngày 1', 'Ngày 2']);
    expect(d.days[0].items).toEqual([]);
  });

  it('lists each item with times, driving estimate, address, phone and notes', () => {
    const [first, own, second] = data().days[0].items;
    const lake = byId.get('ho-lak')!;
    expect(first.name).toBe(lake.name);
    expect(first.time).toMatch(/^7:50–/);
    expect(first.address).toBe('Bến buôn Jun, xã Liên Sơn Lắk');
    expect(first.phone).toBeUndefined();
    expect(first.duration).toBe('chơi 1 giờ 15');
    expect(first.flags).toEqual([]);
    expect(first.drive).toBe('Lái khoảng 20 phút từ Ngã Sáu Buôn Ma Thuột (ước tính)');
    expect(first.note).toBe('Mang áo khoác');
    expect(own).toMatchObject({ name: 'Ăn trưa nhà cô', note: 'Nhắc cô trước' });
    expect(own.drive).toBeUndefined();
    expect(second.drive).toBe(`Lái khoảng 20 phút từ ${lake.name} (ước tính)`);
    expect(data().days[0].back).toBe('Về Buôn Ma Thuột: khoảng 20 phút (ước tính)');
    expect(data().days[1].back).toBeUndefined();
  });

  it('gives the phone when there is one, and flags what to check before going', () => {
    const p: Plan = { ...emptyPlan(2), startDate: '2027-01-18' }; // thứ Hai
    p.slots['1-sang'] = ['ca-te-quan', 'bao-tang-dak-lak'];
    p.slots['1-chieu'] = ['com-camp', 'cho-dem-bmt'];
    p.slots['2-sang'] = ['mo-vua-voi'];
    const [day1, day2] = printData(p, PLACES, BASE, drive).days;
    expect(day1.items.map((i) => i.phone)).toEqual(['0899 374 360', '0983 593 779', '0823 722 766', undefined]);
    expect(day1.items.map((i) => i.flags)).toEqual([
      ['Mở lúc 10:30, bạn tới 7:50.'],
      ['Nghỉ thứ Hai, đổi ngày'],
      ['Chưa xác minh còn mở', 'Vị trí ước chừng'],
      ['Chưa xác minh còn hoạt động, nên đổi điểm khác'],
    ]);
    // Thứ Ba bảo tàng mở lại.
    expect(day2.items[0].flags).toEqual(['Vị trí ước chừng']);
  });

  it('warns about an overlong slot', () => {
    const long = { ...emptyPlan(2), custom: { c_1: { title: 'Dạo', durationMin: 400 } } };
    long.slots['1-sang'] = ['c_1'];
    expect(printData(long, PLACES, BASE, drive).days[0].warnings).toEqual(['Buổi sáng quá 2 giờ 40.']);
  });

  it('keeps unscheduled items at the end and dates the facts from the oldest check', () => {
    expect(data().unscheduled.map((i) => i.name)).toEqual([byId.get('dray-nur')!.name]);
    expect(data().unscheduled[0].time).toBeUndefined();
    const oldest = ['ho-lak', 'yok-don-voi', 'dray-nur'].map((id) => byId.get(id)!.verifiedAt).sort()[0];
    const [y, m, d] = oldest.split('-').map(Number);
    expect(data().checked).toBe(`${d}/${m}/${y}`);
  });
});

describe('printed fixed start time', () => {
  it('prints the tour hours and the wait, like the board', () => {
    const plan = setDayStart(addToSlot(emptyPlan(2), 'yok-don-voi', '1-sang'), 1, 420);
    const item = printData(plan, PLACES, BASE, () => 50).days[0].items[0];
    expect(item.time).toBe('8:00–11:00');
    expect(item.flags).toContain('đến 7:50, chờ 10 phút');
  });
});

describe('printed legs by boat', () => {
  it('nói đi gồm thuyền, không nói lái', () => {
    const plan = addToSlot(addToSlot(emptyPlan(2), 'ho-lak', '1-sang'), 'y-lak-restaurant', '1-trua');
    const day = printData(plan, PLACES, BASE, () => 15).days[0];
    expect(day.items[1].drive).toBe(`Đi khoảng 15 phút, gồm thuyền, từ ${byId.get('ho-lak')!.name} (ước tính)`);
    expect(day.back).toBe('Về Buôn Ma Thuột: khoảng 15 phút, gồm thuyền (ước tính)');
  });
});
