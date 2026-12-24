/** Trạng thái tấm kéo của cả khung: mức đang đứng, chiều cao mỗi mức, phần bản đồ bị che. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { isDetail, type Route } from '../../lib/route';
import { sheetHeights, type Level, type SheetView } from './sheetLevels';

const TAB_BAR = 62;
const DESKTOP = '(min-width: 900px)';
type Low = Exclude<Level, 'cao'>;

const media = () => (typeof window.matchMedia === 'function' ? window.matchMedia(DESKTOP) : null);
const content = () => document.querySelector<HTMLElement>('.khung__chinh');
/** `room` đo từ chính vùng nội dung: đã trừ thanh tab, vùng an toàn và dải thông báo. */
const measure = () => ({
  desktop: media()?.matches ?? false,
  room: content()?.clientHeight || window.innerHeight - TAB_BAR,
});

function useScreen() {
  const [screen, setScreen] = useState(measure);
  useEffect(() => {
    const update = () =>
      setScreen((s) => {
        const n = measure();
        return n.desktop === s.desktop && n.room === s.room ? s : n;
      });
    window.addEventListener('resize', update);
    const m = media();
    m?.addEventListener('change', update);
    // Dải thông báo hiện hay ẩn cũng làm vùng nội dung đổi cao.
    const main = content();
    const observer = main && typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
    if (main) observer?.observe(main);
    update();
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
      m?.removeEventListener('change', update);
    };
  }, []);
  return screen;
}

export function useShellSheet(route: Route, nav: { expanded: boolean; expand(): void; collapse(): void }) {
  const { desktop, room } = useScreen();
  const [low, setLow] = useState<Record<SheetView, Low>>({ 'kham-pha': 'vua', 'chi-tiet': 'vua', 'lich-trinh': 'vua' });
  const paged = route.area === 'cam-nang' || route.area === 'chuan-bi';
  const view: SheetView = route.area === 'lich-trinh' ? 'lich-trinh' : isDetail(route) ? 'chi-tiet' : 'kham-pha';
  const mode: 'sheet' | 'page' = desktop || paged ? 'page' : 'sheet';
  const heights = sheetHeights(view, room);
  const level: Level = nav.expanded ? 'cao' : low[view];

  // Phần bị che chỉ đổi khi tấm đã đứng ở mức thấp hoặc vừa; mức cao thì giữ số cũ.
  const bottom = useRef(0);
  if (mode === 'page') bottom.current = 0;
  else if (level !== 'cao') bottom.current = heights[level];

  const { expand, collapse } = nav;
  // Xoay máy hay nới cửa sổ qua 900px khi đang ở mức cao: không còn tấm kéo, bỏ luôn lớp đó.
  useEffect(() => {
    if (desktop && nav.expanded) collapse();
  }, [desktop, nav.expanded, collapse]);
  const setLevel = useCallback(
    (next: Level) => {
      if (next === 'cao') return expand();
      setLow((s) => ({ ...s, [view]: next }));
      collapse();
    },
    [view, expand, collapse],
  );

  return {
    mode,
    level,
    heights,
    covered: { top: 0, bottom: bottom.current },
    setLevel,
    /** Người dùng kéo bản đồ: tấm về mức thấp, trừ Lịch trình. */
    lower: () => {
      if (mode === 'sheet' && view !== 'lich-trinh') setLevel('thap');
    },
    /** Mỗi lần mở một điểm, trang chi tiết bắt đầu ở mức vừa. */
    resetDetail: () => setLow((s) => ({ ...s, 'chi-tiet': 'vua' })),
  };
}
