/** Bản in nói giờ mở cửa và chuyện quá giờ như trên màn; .ics không hẹn giờ lúc cửa còn đóng. */
import { driveOf, mk, planOf } from './planFixtures';
import { planToIcs } from './ics';
import { printData } from './printPlan';
import { startTimes } from './today';

// Xuất phát 7:30, chặng 5 phút: tới bảo tàng 7:35, mở lúc 8:00.
const museum = mk('m', { name: 'Bảo tàng', open: [{ from: '08:00', to: '17:00' }] });
const places = [museum, mk('a', { durationMin: 90 }), mk('b', { durationMin: 75 })];
const drive = driveOf({}, 5);
const plan = planOf({ '1-sang': ['m', 'a', 'b'] }, 2, { startDate: '2027-01-16' });

it('prints the opening-hour warning under the place, as the board does', () => {
  const day = printData(plan, places, 'x', drive).days[0];
  expect(day.items[0].flags).toEqual(['Mở lúc 8:00, bạn tới 7:35.']);
});

it('prints a small overrun as "sát giờ"', () => {
  // 5+60+5+90+5+75+5 = 245 phút trong buổi 240.
  expect(printData(plan, places, 'x', drive).days[0].warnings).toEqual(['Buổi sáng sát giờ.']);
});

it('puts the calendar event at the time Hôm nay gives, and says when you arrive', () => {
  const ics = planToIcs(plan, places, drive, { now: new Date(0), siteUrl: 'http://x/' })!.replace(/\r\n /g, '');
  expect(startTimes(plan, 1, { places, drive }).get('m')).toBe(480);
  expect(ics).toContain('DTSTART;TZID=Asia/Ho_Chi_Minh:20270116T080000\r\nDTEND;TZID=Asia/Ho_Chi_Minh:20270116T090000');
  expect(ics).toContain('Tới khoảng 7:35\\, mở lúc 8:00.');
});
