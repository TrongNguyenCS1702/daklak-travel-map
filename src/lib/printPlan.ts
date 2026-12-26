/** Dữ liệu cho bản in lịch trình: mỗi ngày một khối, giờ tính như trên bảng lịch. */
import { BMT_ORIGIN, type Place } from '../data/types';
import { durationLabel, fmtMinutes } from './format';
import { stayText } from './placeText';
import { activeSlotKeys, dayEnds, isCustom, slotLoad, type DayNumber, type Plan } from './itinerary';
import { shareLink } from './planLink';
import { closedVisits } from './closedVisits';
import { byBoat } from './travelText';
import { fmtClock, slotTimeline, startNote, type TimelineEntry } from './timeline';
import { dayDate, dayLabel, tripDays } from './tripDate';

const SLOT_WORD = { sang: 'sáng', trua: 'trưa', chieu: 'chiều', toi: 'tối' } as const;
const DEFAULT_PEOPLE = 2;

export interface PrintItem {
  id: string;
  name: string;
  /** "7:50–9:50"; mục chưa xếp không có. */
  time?: string;
  duration: string;
  address?: string;
  phone?: string;
  drive?: string;
  note?: string;
  flags: string[];
}

export interface PrintDay {
  day: DayNumber;
  label: string;
  items: PrintItem[];
  back?: string;
  warnings: string[];
}

export interface PrintData {
  title: string;
  dates?: string;
  people: number;
  days: PrintDay[];
  unscheduled: PrintItem[];
  /** Ngày kiểm tra cũ nhất trong các điểm được in. */
  checked?: string;
  link: string;
}

const fullDate = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;

export function printData(
  plan: Plan,
  places: Place[],
  base: string,
  drive: (a: string, b: string) => number,
): PrintData {
  const byId = new Map(places.map((p) => [p.id, p]));
  const closed = closedVisits(plan);
  const used: Place[] = [];
  const nameOf = (id: string) => (id === BMT_ORIGIN.id ? BMT_ORIGIN.name : (byId.get(id)?.name ?? id));

  const item = (id: string): PrintItem => {
    const own = isCustom(plan, id);
    const place = own ? undefined : byId.get(id);
    if (place) used.push(place);
    const shut = closed.find((v) => v.placeId === id);
    const flags = [
      place?.hidden ? 'Chưa xác minh còn hoạt động, nên đổi điểm khác' : place?.unverified ? 'Chưa xác minh còn mở' : '',
      place?.coordPrecision === 'xa' ? 'Vị trí ước chừng' : '',
      shut ? `Nghỉ ${shut.weekday}, đổi ngày` : '',
    ].filter(Boolean);
    return {
      id,
      name: own ? plan.custom[id].title : (place?.name ?? id),
      duration: own ? durationLabel(plan.custom[id].durationMin).replace('~', '') : place ? (stayText(place) ?? 'nhận phòng') : '',
      address: place?.address,
      phone: place?.phone,
      note: plan.notes[id],
      flags,
    };
  };

  const days = tripDays(plan).map((day): PrintDay => {
    const items: PrintItem[] = [];
    const warnings: string[] = [];
    const ends = dayEnds(plan, day, places);
    let last = ends.from;
    for (const key of activeSlotKeys(plan.days).filter((k) => k.startsWith(`${day}-`))) {
      const load = slotLoad(plan, key, places, drive);
      if (load.overloaded) {
        const slot = key.slice(2) as keyof typeof SLOT_WORD;
        warnings.push(`Buổi ${SLOT_WORD[slot]} quá ${fmtMinutes(load.usedMin - load.capacityMin)}.`);
      }
      slotTimeline(plan, key, places, drive).forEach((t: TimelineEntry) => {
        const own = isCustom(plan, t.id);
        const base = item(t.id);
        const tour = startNote(byId.get(t.id), key, t);
        items.push({
          ...base,
          flags: tour ? [...base.flags, tour.text] : base.flags,
          time: `${fmtClock(t.startMin)}–${fmtClock(t.leaveMin)}`,
          drive:
            !own && t.driveMin > 0
              ? `${byId.get(last)?.board || byId.get(t.id)?.board ? 'Đi' : 'Lái'} khoảng ${fmtMinutes(t.driveMin)}${byBoat(byId.get(last), byId.get(t.id)) ? ', gồm thuyền,' : ''} từ ${nameOf(last)} (ước tính)`
              : undefined,
        });
        if (!own) last = t.id;
      });
    }
    const back = last === ends.to ? 0 : drive(last, ends.to);
    const boat = byBoat(byId.get(last), byId.get(ends.to)) ? ', gồm thuyền' : '';
    // Ngủ lại ngoài phố thì nói ra, kể cả khi điểm cuối đã là chỗ đó.
    const bed = ends.to !== BMT_ORIGIN.id && items.length > 0 && back === 0;
    return {
      day,
      label: dayLabel(plan, day),
      items,
      warnings,
      back: back > 0 ? `Về ${ends.to === BMT_ORIGIN.id ? 'Buôn Ma Thuột' : nameOf(ends.to)}: khoảng ${fmtMinutes(back)}${boat} (ước tính)` : bed ? `Nghỉ đêm ở ${nameOf(ends.to)}.` : undefined,
    };
  });

  const unscheduled = plan.unscheduled.map(item);
  const first = dayDate(plan, 1);
  const end = dayDate(plan, tripDays(plan).at(-1)!);
  const oldest = used.map((p) => p.verifiedAt).sort()[0];

  return {
    title: `Lịch trình Đắk Lắk, ${String(plan.days).replace('.', ',')} ngày`,
    dates: first && end ? `${fullDate(first)} đến ${fullDate(end)}` : undefined,
    people: plan.people ?? DEFAULT_PEOPLE,
    days,
    unscheduled,
    checked: oldest ? oldest.split('-').reverse().map(Number).join('/') : undefined,
    link: shareLink(base, plan),
  };
}
