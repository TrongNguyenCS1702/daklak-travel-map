/** Lịch → file .ics (RFC 5545) để thêm vào Google Calendar, Apple Calendar. Giờ lấy từ dòng thời gian. */
import type { Place } from '../data/types';
import { activeSlotKeys, isCustom, type DayNumber, type Plan } from './itinerary';
import { weekdayOf } from './daySummary';
import { placeUrl } from './mapsLink';
import { openAt } from './openHours';
import { startTimes } from './today';
import { fmtClock, slotTimeline } from './timeline';
import { addDays, parseDate, toISO } from './tripDate';

const TZ = 'Asia/Ho_Chi_Minh';
const MAX_LINE = 75;

const VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  `TZID:${TZ}`,
  'BEGIN:STANDARD',
  'DTSTART:19700101T000000',
  'TZOFFSETFROM:+0700',
  'TZOFFSETTO:+0700',
  'TZNAME:+07',
  'END:STANDARD',
  'END:VTIMEZONE',
];

const escapeText = (s: string): string =>
  s
    .replace(/\\/g, '\\\\')
    .replace(/[;,]/g, '\\$&')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/(?!\t)\p{Cc}/gu, '');

/** Gập dòng quá 75 byte, không cắt giữa một ký tự; dấu cách đầu dòng nối cũng tính vào 75. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  let out = '';
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > MAX_LINE) {
      out += '\r\n ';
      size = 1;
    }
    out += char;
    size += bytes;
  }
  return out;
}

/** Giờ địa phương `YYYYMMDDTHHMMSS`; quá nửa đêm thì sang ngày sau. */
function localTime(date: Date, minutes: number): string {
  const day = toISO(addDays(date, Math.floor(minutes / 1440))).replace(/-/g, '');
  const two = (n: number) => String(n).padStart(2, '0');
  return `${day}T${two(Math.floor(minutes / 60) % 24)}${two(minutes % 60)}00`;
}

/** null khi chưa chọn ngày đi. Mục chưa xếp không vào lịch. */
export function planToIcs(
  plan: Plan,
  places: Place[],
  drive: (a: string, b: string) => number,
  opts: { now: Date; siteUrl: string },
): string | null {
  const start = parseDate(plan.startDate);
  if (!start) return null;
  const byId = new Map(places.map((p) => [p.id, p]));
  const site = opts.siteUrl.split('#')[0];
  const stamp = `${opts.now.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;

  const events = activeSlotKeys(plan.days).flatMap((key) => {
    const day = Number(key.split('-')[0]) as DayNumber;
    const date = addDays(start, day - 1);
    // Cùng giờ với màn Hôm nay: tới trước giờ mở thì việc bắt đầu lúc mở cửa.
    const begins = startTimes(plan, day, { places, drive });
    return slotTimeline(plan, key, places, drive).flatMap((t) => {
      const { id } = t;
      const startMin = begins.get(id) ?? t.startMin;
      const leaveMin = t.leaveMin + startMin - t.startMin;
      const custom = isCustom(plan, id) ? plan.custom[id] : undefined;
      const place = custom ? undefined : byId.get(id);
      const title = custom?.title ?? place?.name;
      if (title === undefined) return [];
      const note = plan.notes[id];
      // App lịch mở bản đồ theo LOCATION và GEO, nên nơi phải đi thuyền ghi chỗ lên thuyền.
      const point = place?.board?.lngLat ?? (place?.coordPrecision === 'xa' ? undefined : place?.lngLat);
      // Chỉ nói "mở lúc" khi chính nơi này lúc tới còn đóng và mở đúng giờ đó; còn lại là bị điểm trước đẩy lùi.
      const there = place && openAt(place, weekdayOf(plan, day), t.startMin);
      const why = there?.state === 'dong' && there.opensAt === startMin ? 'mở lúc' : 'lịch lùi tới';
      const description = [
        startMin > t.startMin && `Tới khoảng ${fmtClock(t.startMin)}, ${why} ${fmtClock(startMin)}.`,
        note && `Ghi chú: ${note}`,
        place && `Chỉ đường${place.board ? ` tới ${place.board.label} (vị trí ước chừng)` : ''}: ${placeUrl(place)}`,
        place && !place.hidden && `Xem điểm này: ${site}#/kham-pha/${place.id}`,
        place?.phone && `Điện thoại đặt chỗ: ${place.phone}`,
      ]
        .filter(Boolean)
        .join('\n');
      return [
        'BEGIN:VEVENT',
        `UID:${id}-${toISO(date)}@daklak-travel`,
        `DTSTAMP:${stamp}`,
        `DTSTART;TZID=${TZ}:${localTime(date, startMin)}`,
        `DTEND;TZID=${TZ}:${localTime(date, leaveMin)}`,
        `SUMMARY:${escapeText(title)}`,
        ...(place
          ? [`LOCATION:${escapeText(place.board ? `${point![1]},${point![0]}` : [place.name, place.address].filter(Boolean).join(', '))}`]
          : []),
        ...(point ? [`GEO:${point[1]};${point[0]}`] : []),
        ...(description ? [`DESCRIPTION:${escapeText(description)}`] : []),
        // Tour chạy đúng giờ: nhắc trước một tiếng.
        ...(place?.startsAt ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(title)}`, 'TRIGGER:-PT1H', 'END:VALARM'] : []),
        'END:VEVENT',
      ];
    });
  });

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Dak Lak Travel//Lich trinh//VI',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:Chuyến đi Đắk Lắk',
    ...VTIMEZONE,
    ...events,
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
