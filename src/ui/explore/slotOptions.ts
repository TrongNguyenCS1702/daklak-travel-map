/** Số liệu cho lớp chọn buổi, tính bằng đúng các hàm mà lịch trình dùng. */
import type { Place, Slot } from '../../data/types';
import { activeSlotKeys, addToSlot, placeAt, removeFromPlan, slotLoad, type Plan, type SlotKey } from '../../lib/itinerary';

export interface SlotOption {
  key: SlotKey;
  /** Phút còn trống (đã trừ chơi và lái của các điểm đang có); âm là đang quá giờ. */
  freeMin: number;
  count: number;
  /** Thêm điểm này vào thì buổi vẫn không quá giờ. */
  fits: boolean;
  /** Điểm đang nằm ở buổi này. */
  current: boolean;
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
    return {
      key,
      freeMin: now.capacityMin - now.usedMin,
      count: base.slots[key]?.length ?? 0,
      fits: !slotLoad(addToSlot(base, place.id, key), key, known, drive).overloaded,
      current: at === key,
    };
  });
}

/**
 * Ô chọn sẵn: buổi hợp nhất còn đủ giờ, rồi tới ô bất kỳ còn đủ giờ; bỏ qua ô đang đứng. Cả lái xe
 * thì không ô nào đủ: lấy ô còn đủ giờ chơi (`need` phút), để không chọn sẵn một ô đã kín. Buổi trưa
 * để dành cho bữa ăn: điểm không ghi hợp buổi trưa chỉ rơi vào đó khi hết chỗ khác.
 */
export function suggestSlot(options: SlotOption[], best: Slot | 'bat-ky', need = 0): SlotKey {
  const others = options.filter((o) => !o.current);
  const day = best === 'trua' ? others : others.filter((o) => !o.key.endsWith('-trua'));
  const matches = best === 'bat-ky' ? day : day.filter((o) => o.key.endsWith(`-${best}`));
  const roomy = (o: SlotOption) => o.freeMin >= need;
  const pick =
    matches.find((o) => o.fits) ??
    day.find((o) => o.fits) ??
    matches.find(roomy) ??
    day.find(roomy) ??
    others.find((o) => o.fits);
  return (pick ?? matches[0] ?? others[0]).key;
}
