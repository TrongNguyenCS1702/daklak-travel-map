/** Hạn để có style (không dựng nổi bản đồ) và hạn tổng để tải xong lớp đầu tiên. */
const STYLE_LIMIT_MS = 20_000;
const LOAD_LIMIT_MS = 60_000;
const STEP_MS = 1_000;

export interface LoadWatchdog {
  /** Style đã dùng được: từ giờ chỉ còn hạn tổng, chờ tile tới. */
  styleReady: () => void;
  stop: () => void;
}

/** Gọi `onTimeout` khi bản đồ tải quá lâu. Thời gian tab bị ẩn không tính. */
export function watchLoad(onTimeout: () => void): LoadWatchdog {
  let waited = 0;
  let limit = STYLE_LIMIT_MS;
  const stop = () => clearInterval(timer);
  const timer = setInterval(() => {
    if (document.hidden) return;
    waited += STEP_MS;
    if (waited < limit) return;
    stop();
    onTimeout();
  }, STEP_MS);
  return {
    styleReady: () => {
      limit = LOAD_LIMIT_MS;
    },
    stop,
  };
}
