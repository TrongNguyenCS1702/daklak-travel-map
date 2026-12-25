/**
 * Khu đang xem, gắn với lịch sử thật của trình duyệt để nút Back đóng lớp trên cùng trước.
 * Có hai loại lớp: trang chi tiết điểm và tấm kéo ở mức cao.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatRoute, isBuild, isDetail, missingText, isShareHash, parseRoute, type Route } from './route';
import { isLikesHash } from './likesLink';

interface Entry {
  /** Số mục trong trang đứng trước mục này: 0 là Back sẽ rời trang. */
  i: number;
  /** Địa chỉ đã mở ra trang này. Mục mức cao chép lại của mục nằm ngay dưới nó. */
  from?: string;
  /** Mục này là tấm kéo mức cao. */
  cao?: boolean;
}

const isMatch = (route: Route) => route.area === 'kham-pha' && !!route.hopY;
const entry = (): Entry => (window.history.state as { dl?: Entry } | null)?.dl ?? { i: 0 };
const url = (hash: string) => window.location.pathname + window.location.search + hash;
const replaceEntry = (dl: Entry, hash = window.location.hash) => window.history.replaceState({ dl }, '', url(hash));
const pushEntry = (dl: Entry, hash: string) => window.history.pushState({ dl }, '', url(hash));

/** Sửa địa chỉ lạ, rồi đọc ra khu đang xem. Link `#p=` giữ nguyên cho tới khi xử lý xong, link tim `#t=` cũng giữ. */
function read() {
  const { hash } = window.location;
  const route = parseRoute(hash);
  if (!isShareHash(hash) && !isLikesHash(hash) && hash !== formatRoute(route)) replaceEntry(entry(), formatRoute(route));
  return { route, expanded: !!entry().cao, from: entry().from };
}

/** `home`: nơi mở khi trang được mở không kèm địa chỉ. */
export function useRoute(home?: () => Route | null) {
  // Ghi địa chỉ trước lần đọc đầu: không vẽ Khám phá (và nạp bản đồ) rồi mới nhảy sang.
  useState(() => {
    const route = !window.location.hash && home?.();
    if (route) replaceEntry(entry(), formatRoute(route));
  });
  const [view, setView] = useState(() => ({ route: parseRoute(window.location.hash), expanded: !!entry().cao, from: entry().from }));
  /** Câu báo khi địa chỉ trỏ tới thứ không có. */
  const [missing, setMissing] = useState('');
  const sync = useCallback(() => {
    // Hỏi trước khi `read` sửa địa chỉ.
    const text = missingText(window.location.hash);
    if (text) setMissing(text);
    setView(read());
  }, []);
  const dismissMissing = useCallback(() => setMissing(''), []);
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
      const current = parseRoute(window.location.hash);
      // Đổi ngày, đổi mục trong cùng danh sách thì vẫn là tấm đó; rời hoặc đổi trang chi tiết thì không.
      // Hôm nay là trang đầy, không có mức cao.
      const toPage = route.area === 'lich-trinh' && !!route.today;
      const stays = current.area === route.area && !isDetail(current) && !isDetail(route) && !toPage;
      const write = () => {
        const { i, from, cao } = entry();
        replaceEntry({ i, from, cao: cao && stays }, formatRoute(route));
        sync();
      };
      const { i, cao } = entry();
      // Rời lớp mức cao: bỏ mục đó trước rồi mới thay mục bên dưới, kẻo mục cũ còn nằm lại.
      if (!cao || stays || i === 0) write();
      else if (!leaving.current) go(1, write);
    },
    [go, sync],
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
      // Hợp ý là một màn riêng trong Khám phá: Back từ đó phải về danh sách, không rời trang.
      const opensMatch = isMatch(target) && !isMatch(current);
      const opensBuild = isBuild(target) && !isBuild(current);
      const layered = isDetail(current) || isMatch(current) || isBuild(current);
      if (current.area !== target.area || opensDetail || opensMatch || opensBuild) {
        pushEntry({ i: i + 1, from: here }, there);
        sync();
      } else if (layered && !isDetail(target) && from === there && i >= (cao ? 2 : 1)) {
        go(cao ? 2 : 1);
      } else {
        replace(target);
      }
    },
    [go, replace, sync],
  );

  /** Nút đóng của trang chi tiết, Hợp ý, Xếp lịch: lùi về chỗ đã mở nó; mở thẳng bằng link thì về khu của nó. */
  const close = useCallback(() => {
    const current = parseRoute(window.location.hash);
    if (leaving.current || !(isDetail(current) || isMatch(current) || isBuild(current))) return;
    const { i, cao } = entry();
    const layers = cao ? 2 : 1;
    const toList = () => replace({ area: isBuild(current) ? 'lich-trinh' : 'kham-pha' });
    if (i >= layers) go(layers);
    else if (i > 0) go(i, toList);
    else toList();
  }, [go, replace]);

  const expand = useCallback(() => {
    const { i, from, cao } = entry();
    if (leaving.current || cao) return;
    pushEntry({ i: i + 1, from, cao: true }, window.location.hash);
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

  return { ...view, missing, dismissMissing, navigate, replace, close, expand, collapse };
}
