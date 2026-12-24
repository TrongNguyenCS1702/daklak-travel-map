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

/** Bấm tay nắm: thấp → vừa → cao → thấp. */
export const nextLevel = (level: Level): Level => ORDER[(ORDER.indexOf(level) + 1) % 3];

/** Mức khi thả tay. `velocity` dương là đang vuốt lên. */
export function snapLevel(height: number, velocity: number, from: Level, heights: Heights): Level {
  if (Math.abs(velocity) > FLICK) return stepLevel(from, velocity > 0 ? 1 : -1);
  return ORDER.reduce((best, l) => (Math.abs(heights[l] - height) < Math.abs(heights[best] - height) ? l : best));
}
