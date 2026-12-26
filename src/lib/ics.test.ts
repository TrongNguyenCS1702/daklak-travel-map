import { describe, expect, it } from 'vitest';
import type { Place } from '../data/types';
import { planToIcs } from './ics';
import { activeSlotKeys, emptyPlan, type Plan } from './itinerary';
import { slotTimeline } from './timeline';

const place = (id: string, extra: Partial<Place> = {}): Place => ({
  id,
  name: `Điểm ${id}`,
  category: 'thien-nhien',
  tier: 'goi-y',
  cluster: 'trung-tam',
  lngLat: [108.5, 12.5],
  durationMin: 60,
  bestSlot: 'bat-ky',
  why: '',
  tips: [],
  photos: [],
  sources: [],
  verifiedAt: '2026-12-01',
  ...extra,
});

const places = [
  place('a', { address: '1 Lê Duẩn; khu A, Buôn Ma Thuột' }),
  place('b', { coordPrecision: 'xa' }),
  place('c', { coordPrecision: 'duong' }),
  place('d', { hidden: true }),
];
const drive = () => 30;
const opts = { now: new Date('2026-12-25T03:04:05.678Z'), siteUrl: 'https://vd.test/daklak/' };

function plan(): Plan {
  const p = emptyPlan(2);
  p.startDate = '2027-01-31';
  p.slots['1-sang'] = ['a', 'b'];
  p.slots['2-toi'] = ['c', 'c_1'];
  p.custom = { c_1: { title: 'Ăn tối, rồi về', durationMin: 45 } };
  p.unscheduled = ['d'];
  p.notes = { a: 'Mang mũ; nước, và \\ áo\nđi sớm', d: 'chưa xếp' };
  return p;
}

const ics = (p: Plan = plan()) => planToIcs(p, places, drive, opts)!;
const unfold = (s: string) => s.replace(/\r\n /g, '');
const events = (s: string) => unfold(s).split('BEGIN:VEVENT').slice(1);
const prop = (block: string, name: string) =>
  block.split('\r\n').find((l) => l.startsWith(`${name}:`) || l.startsWith(`${name};`));

describe('planToIcs', () => {
  it('needs a real start date', () => {
    expect(planToIcs(emptyPlan(2), places, drive, opts)).toBeNull();
    expect(planToIcs({ ...plan(), startDate: '2027-02-30' }, places, drive, opts)).toBeNull();
  });

  it('wraps events in a calendar with the Vietnam time zone, using CRLF only', () => {
    const out = ics();
    expect(out.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:')).toBe(true);
    expect(out.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n')).toBe(true);
    expect(out.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    expect(out).toContain('BEGIN:VTIMEZONE\r\nTZID:Asia/Ho_Chi_Minh\r\n');
    expect(out).toContain('TZOFFSETTO:+0700');
    expect(out).not.toContain('VALARM');
  });

  it('makes one event per scheduled stop and custom item, none for unscheduled', () => {
    const titles = events(ics()).map((e) => prop(e, 'SUMMARY'));
    expect(titles).toEqual([
      'SUMMARY:Điểm a',
      'SUMMARY:Điểm b',
      'SUMMARY:Điểm c',
      'SUMMARY:Ăn tối\\, rồi về',
    ]);
  });

  it('times events from the timeline, across a month end', () => {
    const [a, b, c] = events(ics());
    // Rời nhà 7:30, lái 30 phút, chơi 60 phút.
    expect(prop(a, 'DTSTART')).toBe('DTSTART;TZID=Asia/Ho_Chi_Minh:20270131T080000');
    expect(prop(a, 'DTEND')).toBe('DTEND;TZID=Asia/Ho_Chi_Minh:20270131T090000');
    expect(prop(b, 'DTSTART')).toBe('DTSTART;TZID=Asia/Ho_Chi_Minh:20270131T093000');
    expect(prop(c, 'DTSTART')).toBe('DTSTART;TZID=Asia/Ho_Chi_Minh:20270201T180000');
    expect(prop(a, 'DTSTAMP')).toBe('DTSTAMP:20261225T030405Z');
  });

  it('rolls a time past midnight into the next date', () => {
    const p = plan();
    p.slots['2-toi'] = ['c_1', 'c_2'];
    p.custom = { c_1: { title: 'x', durationMin: 400 }, c_2: { title: 'y', durationMin: 30 } };
    const last = events(ics(p)).at(-1)!;
    expect(prop(last, 'DTSTART')).toBe('DTSTART;TZID=Asia/Ho_Chi_Minh:20270202T004000');
  });

  it('covers every slot the plan has', () => {
    const p = emptyPlan(3);
    p.startDate = '2027-01-16';
    const keys = activeSlotKeys(3);
    p.custom = Object.fromEntries(keys.map((_, i) => [`c_${i}`, { title: `m${i}`, durationMin: 10 }]));
    keys.forEach((k, i) => (p.slots[k] = [`c_${i}`]));
    expect(events(ics(p))).toHaveLength(keys.length);
    expect(keys.every((k) => slotTimeline(p, k, places, drive).length === 1)).toBe(true);
  });

  it('keeps UIDs stable by stop and day', () => {
    const uids = (s: string) => events(s).map((e) => prop(e, 'UID'));
    const first = uids(ics());
    expect(new Set(first).size).toBe(4);
    const moved = plan();
    moved.slots['1-sang'] = ['b', 'a'];
    expect(new Set(uids(ics(moved)))).toEqual(new Set(first));
    const later = { ...plan(), startDate: '2027-03-01' };
    expect(uids(ics(later))[0]).not.toBe(first[0]);
  });

  it('writes location, coordinates, note and directions, escaped', () => {
    const [a, b, c, own] = events(ics());
    expect(prop(a, 'LOCATION')).toBe('LOCATION:Điểm a\\, 1 Lê Duẩn\\; khu A\\, Buôn Ma Thuột');
    expect(prop(a, 'GEO')).toBe('GEO:12.5;108.5');
    expect(prop(b, 'GEO')).toBeUndefined();
    expect(prop(c, 'GEO')).toBe('GEO:12.5;108.5');
    const text = prop(a, 'DESCRIPTION')!;
    expect(text).toContain('Ghi chú: Mang mũ\\; nước\\, và \\\\ áo\\nđi sớm');
    expect(text).toContain('Chỉ đường: https://www.google.com/maps/search/?api=1&query=12.5\\,108.5');
    expect(text).toContain('https://vd.test/daklak/#/kham-pha/a');
    expect(prop(own, 'LOCATION')).toBeUndefined();
    expect(prop(own, 'GEO')).toBeUndefined();
  });

  it('gives no page link for a hidden place', () => {
    const p = plan();
    p.slots['1-sang'] = ['d'];
    p.unscheduled = [];
    expect(events(ics(p))[0]).not.toContain('#/kham-pha/d');
  });

  it('folds long lines at 75 bytes without splitting a character', () => {
    const p = plan();
    p.notes.a = 'Đường đất đỏ 🌄 '.repeat(20);
    const out = ics(p);
    const enc = new TextEncoder();
    for (const line of out.split('\r\n')) {
      expect(enc.encode(line).length).toBeLessThanOrEqual(75);
      expect(line).not.toMatch(/\p{Surrogate}/u);
    }
    expect(unfold(out)).toContain(p.notes.a);
  });
});

describe('planToIcs: nơi phải đi thuyền', () => {
  it('lịch chỉ tới chỗ đón thuyền và nói là ước chừng', () => {
    const board = { lngLat: [108.1785, 12.417] as [number, number], label: 'chỗ đón thuyền ở thị trấn Liên Sơn' };
    const p = emptyPlan(2);
    p.startDate = '2027-01-31';
    p.slots['1-sang'] = ['t'];
    const [block] = events(planToIcs(p, [place('t', { board })], drive, opts)!);
    expect(prop(block, 'GEO')).toBe('GEO:12.417;108.1785');
    expect(prop(block, 'LOCATION')).toBe('LOCATION:12.417\\,108.1785');
    expect(prop(block, 'DESCRIPTION')).toContain('chỗ đón thuyền ở thị trấn Liên Sơn (vị trí ước chừng)');
    expect(prop(block, 'DESCRIPTION')).toContain('query=12.417\\,108.1785');
  });
});

describe('booking details', () => {
  const list = [place('t', { phone: '0961 382 323', startsAt: '08:00' }), place('q')];
  const p = emptyPlan(2);
  p.startDate = '2027-01-16';
  p.slots['1-sang'] = ['t', 'q'];
  const [tour, other] = events(planToIcs(p, list, drive, opts)!);

  it('carries the phone number to book with', () => {
    expect(prop(tour, 'DESCRIPTION')).toContain('Điện thoại đặt chỗ: 0961 382 323');
    expect(prop(other, 'DESCRIPTION')).not.toContain('Điện thoại');
  });

  it('rings an hour before something with a fixed time, and only that', () => {
    expect(tour).toContain(['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Điểm t', 'TRIGGER:-PT1H', 'END:VALARM', 'END:VEVENT'].join('\r\n'));
    expect(other).not.toContain('VALARM');
  });
});
