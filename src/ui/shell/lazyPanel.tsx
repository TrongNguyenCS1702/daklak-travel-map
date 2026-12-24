/**
 * Khu nạp khi cần. Khác React.lazy: đã nạp trước thì vẽ ngay (đổi tab không chớp), tải hỏng thì báo
 * và cho thử lại chứ không làm trắng trang.
 */
import { useEffect, useState, type ComponentType } from 'react';
import { useOnline } from '../../offline/useOnline';

export default function lazyPanel<P extends object>(load: () => Promise<{ default: ComponentType<P> }>, label: string) {
  let Loaded: ComponentType<P> | null = null;
  let pending: Promise<void> | null = null;
  /** Các khung đang chờ: tải được (kể cả do nạp trước) thì vẽ lại, không cần bấm. */
  const waiting = new Set<() => void>();
  const fetchPanel = () =>
    (pending ??= load().then(
      (m) => {
        Loaded = m.default;
        waiting.forEach((show) => show());
      },
      (error) => {
        pending = null;
        throw error;
      },
    ));

  function Panel(props: P) {
    const [, redraw] = useState(0);
    const [tries, setTries] = useState(0);
    const [failed, setFailed] = useState(false);
    const online = useOnline();
    const empty = !Loaded;
    useEffect(() => {
      if (!empty) return;
      let live = true;
      const show = () => redraw((n) => n + 1);
      // Nạp xong ngay giữa lúc vẽ và lúc này.
      if (Loaded) return show();
      waiting.add(show);
      fetchPanel().catch(() => live && setFailed(true));
      return () => {
        live = false;
        waiting.delete(show);
      };
    }, [tries]);
    if (Loaded) return <Loaded {...props} />;
    return (
      <div className="khu khu-cho">
        <div className="khu__cuon khu__trang">
          <h2 className="khu__ten">{label}</h2>
          {failed ? (
            <>
              <p role="alert">
                {online ? 'Chưa tải được phần này. Kiểm tra mạng rồi thử lại.' : 'Đang mất mạng. Có mạng lại thì bấm Thử lại.'}
              </p>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => {
                  setFailed(false);
                  setTries((n) => n + 1);
                }}
              >
                Thử lại
              </button>
              {/* Có trình duyệt nhớ luôn lần tải hỏng: chỉ tải lại trang mới lấy được file. */}
              {/* Đang mất mạng mà tải lại là ra trang lỗi của trình duyệt. */}
              {tries > 0 && online && (
                <button type="button" className="btn btn--ghost" onClick={() => window.location.reload()}>
                  Tải lại trang
                </button>
              )}
            </>
          ) : (
            <p role="status">Đang mở…</p>
          )}
        </div>
      </div>
    );
  }
  /** Nạp trước (lúc rảnh, lúc rê vào tab); hỏng thì để lần mở thật báo. */
  Panel.preload = (): Promise<void> => fetchPanel().catch(() => {});
  return Panel;
}
