/**
 * Đưa focus tới chỗ hợp lý sau khi một nút vừa bấm biến mất, để nó không rơi về body. Thử sau khi
 * màn vẽ lại, chờ thêm nếu khu đích còn đang nạp. Lần gọi sau huỷ lần trước.
 */
export type FocusTarget = string | HTMLElement | null | undefined;

const TRIES = 40;
const WAIT_MS = 50;
let timer: ReturnType<typeof setTimeout> | undefined;

function take(target: FocusTarget, options?: FocusOptions): boolean {
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
  if (!el?.isConnected) return false;
  el.focus(options);
  return document.activeElement === el;
}

/** `targets` theo thứ tự ưu tiên; chờ hết lượt mà không có thì về vùng nội dung. */
export function focusSoon(targets: FocusTarget | FocusTarget[], options?: FocusOptions): void {
  const list = Array.isArray(targets) ? targets : [targets];
  /** Nút vừa bấm có thể còn đang giữ focus lúc gọi. */
  const from = document.activeElement;
  /** Người dùng đã sang chỗ khác thì thôi, không giật focus về. */
  const movedOn = () => document.activeElement !== document.body && document.activeElement !== from;
  const attempt = (left: number) => {
    timer = setTimeout(
      () => {
        if (typeof document === 'undefined' || list.some((t) => take(t, options))) return;
        if (movedOn()) return;
        if (left > 1) attempt(left - 1);
        else take('#noi-dung', options);
      },
      left === TRIES ? 0 : WAIT_MS,
    );
  };
  clearTimeout(timer);
  attempt(TRIES);
}
