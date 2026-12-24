/** Ba mức của tấm kéo (điện thoại). Số đo theo bảng "Tấm kéo" trong bản thiết kế. */
export type Level = 'thap' | 'vua' | 'cao';
export type SheetView = 'kham-pha' | 'chi-tiet' | 'lich-trinh';
export type Heights = Record<Level, number>;

const ORDER: Level[] = ['thap', 'vua', 'cao'];
/** Vuốt nhanh hơn mức này (px/ms) thì nhảy một mức. */
const FLICK = 0.5;
const TAB_BAR = 62;

/** `room`: chiều cao vùng phía trên thanh tab. */
export function sheetHeights(view: SheetView, room: number): Heights {
  const raw: Heights =
    view === 'kham-pha'
      ? // Mức cao dừng dưới ô tìm.
        { thap: 76, vua: 348, cao: room - 74 }
      : view === 'chi-tiet'
        ? { thap: 132, vua: Math.round((room + TAB_BAR) * 0.55), cao: room }
        : // Mức vừa: mép trên ở y = 214.
          { thap: 212, vua: room - 214, cao: room };
  const cao = Math.max(0, Math.min(raw.cao, room));
  const thap = Math.min(raw.thap, cao);
  return { thap, vua: Math.min(Math.max(raw.vua, thap), cao), cao };
}

export const stepLevel = (level: Level, by: 1 | -1): Level => ORDER[Math.max(0, Math.min(2, ORDER.indexOf(level) + by))];

/**
 * Bấm tay nắm: thấp → vừa → cao → thấp. Màn thấp (điện thoại nằm ngang) có hai mức cao bằng nhau:
 * bỏ qua mức trông y như đang đứng, và trong hai mức trùng thì lấy mức trên để nội dung cuộn được.
 */
export function nextLevel(level: Level, heights?: Heights): Level {
  const i = ORDER.indexOf(level);
  const cycle = [ORDER[(i + 1) % 3], ORDER[(i + 2) % 3]];
  if (!heights) return cycle[0];
  const to = cycle.find((l) => heights[l] !== heights[level]);
  if (!to) return cycle[0];
  return ORDER.reduce((best, l) => (heights[l] === heights[to] ? l : best), to);
}

/** Mức khi thả tay. `velocity` dương là đang vuốt lên. */
export function snapLevel(height: number, velocity: number, from: Level, heights: Heights): Level {
  if (Math.abs(velocity) > FLICK) return stepLevel(from, velocity > 0 ? 1 : -1);
  return ORDER.reduce((best, l) => (Math.abs(heights[l] - height) < Math.abs(heights[best] - height) ? l : best));
}
