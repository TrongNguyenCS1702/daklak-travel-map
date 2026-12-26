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
  /** Số mục phải lùi để đóng màn này, khi ngay dưới nó còn một bản cũ của chính màn đó. */
  lui?: number;
  /** Chỗ đã cuộn của trang chi tiết khi rời nó sang một trang chi tiết khác. */
  cuon?: number;
}

const isMatch = (route: Route) => route.area === 'kham-pha' && !!route.hopY;
const isToday = (route: Route) => route.area === 'lich-trinh' && !!route.today;
/** Bảng Cả chuyến của Lịch trình. */
const isBoard = (route: Route) => route.area === 'lich-trinh' && !route.today && !route.build;
const entry = (): Entry => (window.history.state as { dl?: Entry } | null)?.dl ?? { i: 0 };
const url = (hash: string) => window.location.pathname + window.location.search + hash;
const replaceEntry = (dl: Entry, hash = window.location.hash) => window.history.replaceState({ dl }, '', url(hash));
const pushEntry = (dl: Entry, hash: string) => window.history.pushState({ dl }, '', url(hash));

/** Sửa địa chỉ lạ, rồi đọc ra khu đang xem. Link `#p=` giữ nguyên cho tới khi xử lý xong, link tim `#t=` cũng giữ. */
function read() {
  const { hash } = window.location;
  const route = parseRoute(hash);
  if (!isShareHash(hash) && !isLikesHash(hash) && hash !== formatRoute(route)) replaceEntry(entry(), formatRoute(route));
  return { route, expanded: !!entry().cao, from: entry().from, scroll: entry().cuon };
}

/** `home`: nơi mở khi trang được mở không kèm địa chỉ. */
export function useRoute(home?: () => Route | null) {
  // Ghi địa chỉ trước lần đọc đầu: không vẽ Khám phá (và nạp bản đồ) rồi mới nhảy sang.
  useState(() => {
    const route = !window.location.hash && home?.();
    if (route) replaceEntry(entry(), formatRoute(route));
  });
  const [view, setView] = useState(() => ({ route: parseRoute(window.location.hash), expanded: !!entry().cao, from: entry().from, scroll: entry().cuon }));
  /** Câu báo khi địa chỉ trỏ tới thứ không có. */
  const [missing, setMissing] = useState('');
  /** Mục đang đứng ở lần đọc gần nhất, để biết link dán vào được chồng lên đâu. */
  const last = useRef({ entry: entry(), hash: window.location.hash });
  const sync = useCallback(() => {
    // Hỏi trước khi `read` sửa địa chỉ.
    const text = missingText(window.location.hash);
    if (text) setMissing(text);
    setView(read());
    last.current = { entry: entry(), hash: window.location.hash };
  }, []);
  const dismissMissing = useCallback(() => setMissing(''), []);
  /** Đang chờ `history.go` chạy xong: bấm đúp không được lùi hai lần. */
  const leaving = useRef<{ then?: () => void } | null>(null);

  useEffect(() => {
    const onChange = () => {
      // Dán link tim vào tab đang mở: trình duyệt thêm một mục chưa có state. Ghi nó nằm trên mục
      // vừa đứng, để Đóng lùi về đó chứ không đổi nó thành một danh sách thứ hai.
      if (window.history.state == null && isLikesHash(window.location.hash)) {
        const { entry: under, hash } = last.current;
        const again = isMatch(parseRoute(hash));
        replaceEntry({
          i: under.i + 1,
          from: again ? under.from : formatRoute(parseRoute(hash)),
          lui: again ? (under.lui ?? 1) + (under.cao ? 2 : 1) : undefined,
        });
      }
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
        const { i, from, cao, lui } = entry();
        // Đổi điểm ngay trên bản đồ vẫn là lớp đó: Đóng vẫn về nơi xuất phát.
        const keep = (isDetail(route) && isDetail(current)) || (isMatch(route) && (isMatch(current) || isLikesHash(window.location.hash)));
        replaceEntry({ i, from, cao: cao && stays, lui: keep ? lui : undefined }, formatRoute(route));
        sync();
      };
      const { i, cao } = entry();
      // Rời lớp mức cao: bỏ mục đó trước rồi mới thay mục bên dưới, kẻo mục cũ còn nằm lại.
      if (!cao || stays || i === 0) write();
      else if (!leaving.current) go(1, write);
    },
    [go, sync],
  );

  /** `cuon`: mở một điểm từ trong trang điểm khác; thêm lịch sử để Back về đúng chỗ đang đọc. */
  const navigate = useCallback(
    (target: Route, cuon?: number) => {
      if (leaving.current) return;
      const current = parseRoute(window.location.hash);
      const here = formatRoute(current);
      const there = formatRoute(target);
      if (here === there) return;
      const { i, from, cao, lui } = entry();
      const opensDetail = isDetail(target) && !isDetail(current);
      // Hợp ý là một màn riêng trong Khám phá: Back từ đó phải về danh sách, không rời trang.
      const opensMatch = isMatch(target) && !isMatch(current);
      const opensBuild = isBuild(target) && !isBuild(current);
      const layered = isDetail(current) || isMatch(current) || isBuild(current);
      // Hôm nay mở từ Cả chuyến là một màn nằm trên nó: Back, "Cả chuyến", "Xem thêm gợi ý" đều lùi về.
      const opensToday = isToday(target) && isBoard(current);
      const leavesToday = isBoard(target) && isToday(current) && i > 0 && !!from && isBoard(parseRoute(from));
      if (cuon !== undefined && isDetail(current) && isDetail(target)) {
        replaceEntry({ ...entry(), cuon });
        pushEntry({ i: i + 1, from, lui: (lui ?? 1) + (cao ? 1 : 0) + 1 }, there);
        sync();
      } else if (current.area !== target.area || opensDetail || opensMatch || opensBuild || opensToday) {
        pushEntry({ i: i + 1, from: here }, there);
        sync();
      } else if (leavesToday) {
        go(1, () => replace(target));
      } else if (layered && !isDetail(target) && from === there && i >= (lui ?? 1) + (cao ? 1 : 0)) {
        go((lui ?? 1) + (cao ? 1 : 0));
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
    const { i, cao, lui } = entry();
    const layers = (lui ?? 1) + (cao ? 1 : 0);
    const toList = () => replace({ area: isBuild(current) ? 'lich-trinh' : 'kham-pha' });
    if (i >= layers) go(layers);
    else if (i > 0) go(i, toList);
    else toList();
  }, [go, replace]);

  const expand = useCallback(() => {
    const { i, from, cao, lui } = entry();
    if (leaving.current || cao) return;
    pushEntry({ i: i + 1, from, cao: true, lui }, window.location.hash);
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
