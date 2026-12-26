/**
 * Mỗi ngày đi từ đâu, về đâu: từ chỗ ngủ đêm trước, về chỗ ngủ đêm đó; không ngủ lại đâu thì là Buôn Ma Thuột.
 * Lịch, Hôm nay, bản in và bản đồ cùng dùng hàm này.
 */
import { BMT_ORIGIN } from '../data/types';

/** Một chỗ trong ngày, theo thứ tự đi. `late`: xếp ở buổi chiều hoặc tối. */
export interface NightStop { id: string; late?: boolean }
export interface DayEnds { from: string; to: string }

/**
 * Chỗ ngủ đêm đó: điểm cuối ngày là chỗ lưu trú; không thì chỗ lưu trú đã xếp buổi chiều, tối (nhận phòng rồi
 * đi ăn, xong về ngủ). Ghé chỗ lưu trú buổi sáng, trưa rồi đi tiếp thì không phải ngủ ở đó.
 */
function nightOf(stops: NightStop[], lodging: (id: string) => boolean): string | undefined {
  const last = stops[stops.length - 1];
  if (last && lodging(last.id)) return last.id;
  return stops.filter((s) => s.late && lodging(s.id)).pop()?.id;
}

/** Đi từ đâu, về đâu của từng ngày. Ngày không đi đâu thì vẫn ở chỗ đã ngủ. */
export function dayChain(days: NightStop[][], lodging: (id: string) => boolean): DayEnds[] {
  let night: string = BMT_ORIGIN.id;
  return days.map((stops) => {
    const from = night;
    if (stops.length) night = nightOf(stops, lodging) ?? BMT_ORIGIN.id;
    return { from, to: night };
  });
}
