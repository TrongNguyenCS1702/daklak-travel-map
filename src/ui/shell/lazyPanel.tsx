/**
 * Khu nạp khi cần. Khác React.lazy: đã nạp trước thì vẽ ngay (đổi tab không chớp), tải hỏng thì báo
 * và cho thử lại chứ không làm trắng trang.
 */
import { useEffect, useState, type ComponentType } from 'react';

export default function lazyPanel<P extends object>(load: () => Promise<{ default: ComponentType<P> }>, label: string) {
  let Loaded: ComponentType<P> | null = null;
  let pending: Promise<void> | null = null;
  const fetchPanel = () =>
    (pending ??= load().then(
      (m) => {
        Loaded = m.default;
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
    useEffect(() => {
      if (Loaded) return;
      let live = true;
      fetchPanel().then(
        () => live && redraw((n) => n + 1),
        () => live && setFailed(true),
      );
      return () => {
        live = false;
      };
    }, [tries]);
    if (Loaded) return <Loaded {...props} />;
    return (
      <div className="khu khu-cho">
        <div className="khu__cuon khu__trang">
          <h2 className="khu__ten">{label}</h2>
          {failed ? (
            <>
              <p role="alert">Chưa tải được phần này. Kiểm tra mạng rồi thử lại.</p>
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
              {tries > 0 && (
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
