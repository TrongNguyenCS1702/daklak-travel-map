/** Số liệu cho lớp chọn buổi, tính bằng đúng các hàm mà lịch trình dùng. */
import type { Place, Slot } from '../../data/types';
import { dayOf, weekdayOf } from '../../lib/daySummary';
import { activeSlotKeys, addToSlot, placeAt, removeFromPlan, slotLoad, type Plan, type SlotKey } from '../../lib/itinerary';
import { closedSince, openAt, openDuring } from '../../lib/openHours';
import { fmtClock, slotTimeline } from '../../lib/timeline';
import { WEEKDAYS } from '../../lib/tripDate';

export interface SlotOption {
  key: SlotKey;
  /** Phút còn trống (đã trừ chơi và lái của các điểm đang có); âm là đang quá giờ. */
  freeMin: number;
  count: number;
  /** Thêm điểm này vào thì buổi vẫn không quá giờ. */
  fits: boolean;
  /** Điểm đang nằm ở buổi này. */
  current: boolean;
  /** Lúc tới theo ô này thì điểm không mở trọn: câu ngắn ghi ngay trên ô. */
  shut?: string;
  /** Tới sớm, chờ không quá một giờ là vào được: vẫn là ô tốt. */
  opens?: string;
}

const WAIT_OK = 60;

/** "Nghỉ thứ Hai", "Đóng 17:00", "Mở 9:00"; không biết chắc thì không nói gì. */
function shutText(plan: Plan, key: SlotKey, place: Place, known: Place[], drive: (a: string, b: string) => number): Pick<SlotOption, 'shut' | 'opens'> | undefined {
  const day = dayOf(key);
  const weekday = weekdayOf(plan, day);
  const t = slotTimeline(plan, key, known, drive).find((x) => x.id === place.id);
  if (!t || openDuring(place, weekday, t.startMin, t.leaveMin) !== false) return;
  // Chưa chọn ngày mà vẫn chắc là đóng: đọc giờ ở một ngày nơi đó có mở.
  const on =
    weekday ?? [1, 2, 3, 4, 5, 6, 0].find((d) => { const s = openAt(place, d, t.startMin); return s.state !== 'dong' || !s.closedAllDay; }) ?? 1;
  const at = openAt(place, on, t.startMin);
  if (at.state === 'mo') return { shut: `Đóng ${fmtClock(at.until)}` };
  if (at.state !== 'dong') return;
  if (at.closedAllDay) return { shut: weekday === null ? 'Nghỉ' : `Nghỉ ${WEEKDAYS[weekday]}` };
  if (at.opensAt !== undefined) {
    const text = `Mở ${fmtClock(at.opensAt)}`;
    const wait = at.opensAt - t.startMin;
    const fine = wait <= WAIT_OK && openDuring(place, weekday, at.opensAt, at.opensAt + t.leaveMin - t.startMin) !== false;
    return fine ? { opens: text } : { shut: text };
  }
  const since = closedSince(place, on, t.startMin);
  return { shut: since === undefined ? 'Đã đóng' : `Đóng ${fmtClock(since)}` };
}

export function slotOptions(
  plan: Plan,
  place: Place,
  known: Place[],
  drive: (a: string, b: string) => number,
): SlotOption[] {
  const at = placeAt(plan, place.id);
  const base = removeFromPlan(plan, place.id);
  return activeSlotKeys(plan.days).map((key) => {
    const now = slotLoad(base, key, known, drive);
    const added = addToSlot(base, place.id, key);
    return {
      key,
      freeMin: now.capacityMin - now.usedMin,
      count: base.slots[key]?.length ?? 0,
      fits: !slotLoad(added, key, known, drive).overloaded,
      current: at === key,
      ...shutText(added, key, place, known, drive),
    };
  });
}

/**
 * Ô chọn sẵn: buổi hợp nhất còn đủ giờ, rồi tới ô bất kỳ còn đủ giờ; bỏ qua ô đang đứng. Cả lái xe
 * thì không ô nào đủ: lấy ô còn đủ giờ chơi (`need` phút), để không chọn sẵn một ô đã kín. Buổi trưa
 * để dành cho bữa ăn: điểm không ghi hợp buổi trưa chỉ rơi vào đó khi hết chỗ khác. Ô mà điểm đang
 * nghỉ hay đóng cửa chỉ được chọn khi không còn ô mở cửa nào.
 */
export function suggestSlot(options: SlotOption[], best: Slot | 'bat-ky', need = 0): SlotKey {
  const free = options.filter((o) => !o.current);
  const open = free.filter((o) => !o.shut);
  const others = open.length ? open : free;
  const day = best === 'trua' ? others : others.filter((o) => !o.key.endsWith('-trua'));
  const matches = best === 'bat-ky' ? day : day.filter((o) => o.key.endsWith(`-${best}`));
  const roomy = (o: SlotOption) => o.freeMin >= need;
  const pick =
    matches.find((o) => o.fits) ??
    day.find((o) => o.fits) ??
    matches.find(roomy) ??
    day.find(roomy) ??
    others.find((o) => o.fits);
  return (pick ?? matches[0] ?? day[0] ?? others[0]).key;
}
