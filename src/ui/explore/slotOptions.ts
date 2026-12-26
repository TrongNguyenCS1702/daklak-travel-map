/** Số liệu cho lớp chọn buổi, tính bằng đúng các hàm mà lịch trình dùng. */
import type { Place, Slot } from '../../data/types';
import { addsProblem, dayHealth, dayOf, weekdayOf, type Health } from '../../lib/daySummary';
import { activeSlotKeys, placeAt, removeFromPlan, type DayNumber, type Plan, type SlotKey } from '../../lib/itinerary';
import { closedSince, openAt, openDuring } from '../../lib/openHours';
import { addBeforeSunset, isSunsetSpot } from '../../lib/sunset';
import { fmtClock, slotTimeline } from '../../lib/timeline';
import { WEEKDAYS } from '../../lib/tripDate';

export interface SlotOption {
  key: SlotKey;
  /** Phút còn trống từ lúc xong các điểm đang có tới mốc hết buổi (`slotLoad`); âm là đang quá giờ. */
  freeMin: number;
  count: number;
  /** Thêm điểm này vào thì không buổi nào của chuyến quá giờ thêm: tính cả lái tới, lái đi và đường về. */
  fits: boolean;
  /** Vừa giờ và không sinh cảnh báo nào khác (trời tối, lỡ hoàng hôn, trễ tour, lái quá nhiều). */
  clean: boolean;
  /** Phút lái thật tăng thêm của cả chuyến: nhỏ là ngày đó có điểm gần. */
  addedMin: number;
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
  const ctx = { places: known.filter((p) => p.id === place.id || placeAt(base, p.id) !== null), drive };
  const sunset = isSunsetSpot(place);
  const keys = activeSlotKeys(plan.days);
  const days = [...new Set(keys.map(dayOf))] as DayNumber[];
  // Đổi chỗ ngủ hay điểm cuối ngày thì cả ngày khác cũng đổi: đo hết các ngày.
  const measure = (p: Plan): Health[] => days.map((d) => dayHealth(p, d, ctx));
  const before = measure(base);
  return keys.map((key) => {
    const now = before.flatMap((h) => h.walk).find((w) => w.key === key)!.load;
    const added = addBeforeSunset(base, place.id, key, known);
    const after = measure(added);
    // Giờ mở cửa của chính điểm này đã có câu riêng (`shut`, `opens`).
    for (const h of after) h.closed.delete(place.id);
    const fits = after.every((h, i) => [...h.over].every(([k, min]) => min <= (before[i].over.get(k) ?? 0)));
    return {
      key,
      freeMin: now.capacityMin - now.usedMin,
      count: base.slots[key]?.length ?? 0,
      fits,
      // Điểm hoàng hôn xếp giữa chiều thì không kịp ngắm: để ngày khác tốt hơn.
      clean: fits && after.every((h, i) => !addsProblem(before[i], h)) && (!sunset || !key.endsWith('-chieu') || after.some((h) => h.seen.has(place.id))),
      addedMin: after.reduce((sum, h, i) => sum + h.drive - before[i].drive, 0),
      current: at === key,
      ...shutText(added, key, place, known, drive),
    };
  });
}

/** Lệch buổi hợp nhất thì coi như phải lái thêm chừng này phút; lệch sang buổi tối còn kém hơn. */
const WRONG_SLOT = 60;
const WRONG_EVENING = 90;

/**
 * Ô chọn sẵn: không làm buổi nào quá giờ khi còn ô khác vừa; trong các ô vừa thì ít lái thêm nhất, có
 * tính buổi hợp nhất. Không ô nào vừa: lấy ô còn đủ giờ chơi (`need` phút), rồi tới ô hợp buổi còn rộng
 * nhất, để không chọn sẵn một ô đã kín. Buổi trưa để dành cho bữa ăn: điểm không ghi hợp buổi trưa chỉ rơi vào đó khi hết chỗ khác. Ô mà
 * điểm đang nghỉ hay đóng cửa chỉ được chọn khi không còn ô mở cửa nào. Điểm hoàng hôn (`sunset`) thì buổi chiều
 * nào còn vừa cũng đứng trước mọi buổi khác, dù phải lái thêm.
 */
export function suggestSlot(options: SlotOption[], best: Slot | 'bat-ky', need = 0, sunset = false): SlotKey {
  const free = options.filter((o) => !o.current);
  const open = free.filter((o) => !o.shut);
  const others = open.length ? open : free;
  const day = best === 'trua' ? others : others.filter((o) => !o.key.endsWith('-trua'));
  const suits = (o: SlotOption) => best === 'bat-ky' || o.key.endsWith(`-${best}`);
  const cost = (o: SlotOption) => o.addedMin + (suits(o) ? 0 : o.key.endsWith('-toi') ? WRONG_EVENING : WRONG_SLOT);
  const cheapest = (list: SlotOption[]) => [...list].sort((a, b) => cost(a) - cost(b))[0];
  const roomy = (o: SlotOption) => o.freeMin >= need;
  const afternoons = sunset ? open.filter((o) => o.key.endsWith('-chieu') && o.fits) : [];
  const pick =
    cheapest(afternoons.filter((o) => o.clean)) ??
    cheapest(afternoons) ??
    cheapest(day.filter((o) => o.clean)) ??
    cheapest(day.filter((o) => o.fits)) ??
    cheapest(others.filter((o) => o.fits)) ??
    day.find((o) => suits(o) && roomy(o)) ??
    day.find(roomy);
  const widest = [...day.filter(suits)].sort((a, b) => b.freeMin - a.freeMin)[0];
  return (pick ?? widest ?? day[0] ?? others[0]).key;
}
