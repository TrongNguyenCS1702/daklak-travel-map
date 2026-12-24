/**
 * Khu đang xem, gắn với lịch sử thật của trình duyệt để nút Back đóng lớp trên cùng trước.
 * Có hai loại lớp: trang chi tiết điểm và tấm kéo ở mức cao.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatRoute, isDetail, isShareHash, parseRoute, type Route } from './route';

interface Entry {
  /** Số mục trong trang đứng trước mục này: 0 là Back sẽ rời trang. */
  i: number;
  /** Địa chỉ của mục ngay trước. */
  from?: string;
  /** Mục này là tấm kéo mức cao. */
  cao?: boolean;
}

const entry = (): Entry => (window.history.state as { dl?: Entry } | null)?.dl ?? { i: 0 };
const url = (hash: string) => window.location.pathname + window.location.search + hash;
const replaceEntry = (dl: Entry, hash = window.location.hash) => window.history.replaceState({ dl }, '', url(hash));
const pushEntry = (dl: Entry, hash: string) => window.history.pushState({ dl }, '', url(hash));

/** Sửa địa chỉ lạ, rồi đọc ra khu đang xem. Link `#p=` giữ nguyên cho tới khi xử lý xong. */
function read() {
  const { hash } = window.location;
  const route = parseRoute(hash);
  if (!isShareHash(hash) && hash !== formatRoute(route)) replaceEntry(entry(), formatRoute(route));
  return { route, expanded: !!entry().cao };
}

export function useRoute() {
  const [view, setView] = useState(() => ({ route: parseRoute(window.location.hash), expanded: !!entry().cao }));
  const sync = useCallback(() => setView(read()), []);
  /** Đang chờ `history.go` chạy xong: bấm đúp không được lùi hai lần. */
  const leaving = useRef<{ then?: () => void } | null>(null);

  useEffect(() => {
    const onChange = () => {
      const then = leaving.current?.then;
      leaving.current = null;
      then?.();
      sync();
    };
    window.addEventListener('popstate', onChange);
    window.addEventListener('hashchange', onChange);
    sync();
    return () => {
      window.removeEventListener('popstate', onChange);
      window.removeEventListener('hashchange', onChange);
    };
  }, [sync]);

  const go = useCallback((steps: number, then?: () => void) => {
    leaving.current = { then };
    window.history.go(-steps);
  }, []);

  /** Thay mục hiện tại bằng `route`, không thêm lịch sử. */
  const replace = useCallback(
    (route: Route) => {
      const { i, from, cao } = entry();
      const stays = parseRoute(window.location.hash).area === route.area && !isDetail(route);
      replaceEntry({ i, from, cao: cao && stays }, formatRoute(route));
      sync();
    },
    [sync],
  );

  const navigate = useCallback(
    (target: Route) => {
      if (leaving.current) return;
      const current = parseRoute(window.location.hash);
      const here = formatRoute(current);
      const there = formatRoute(target);
      if (here === there) return;
      const { i, from, cao } = entry();
      const opensDetail = isDetail(target) && !isDetail(current);
      if (current.area !== target.area || opensDetail) {
        pushEntry({ i: i + 1, from: here }, there);
        sync();
      } else if (isDetail(current) && !isDetail(target) && from === there && i > 0) {
        go(cao && i > 1 ? 2 : 1);
      } else {
        replace(target);
      }
    },
    [go, replace, sync],
  );

  /** Nút đóng của trang chi tiết: lùi về chỗ đã mở nó. */
  const close = useCallback(() => {
    const current = parseRoute(window.location.hash);
    if (leaving.current || !isDetail(current)) return;
    const { i, cao } = entry();
    const layers = cao ? 2 : 1;
    const toList = () => replace({ area: 'kham-pha' });
    if (i >= layers) go(layers);
    else if (i > 0) go(i, toList);
    else toList();
  }, [go, replace]);

  const expand = useCallback(() => {
    const { i, cao } = entry();
    if (leaving.current || cao) return;
    pushEntry({ i: i + 1, from: formatRoute(parseRoute(window.location.hash)), cao: true }, window.location.hash);
    sync();
  }, [sync]);

  const collapse = useCallback(() => {
    const { i, from, cao } = entry();
    if (leaving.current || !cao) return;
    if (i > 0) go(1);
    else {
      replaceEntry({ i, from });
      sync();
    }
  }, [go, sync]);

  return { ...view, navigate, replace, close, expand, collapse };
}
