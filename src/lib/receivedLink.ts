/**
 * Link `#p=` đang chờ chọn và các link đã xử lý xong.
 *
 * Mục lịch sử mới (dán địa chỉ, bấm link) chưa có `state`; mục do Back, Tiến hay tải lại đưa về thì
 * đã có. Nhờ đó mở lại một link có chủ ý thì vẫn hiện, còn lịch sử đưa lại link đã xử lý thì bỏ.
 * Nhớ trong sessionStorage; bị chặn thì chỉ nhớ được tới lúc tải lại trang.
 */
import { isShareHash } from './route';

const PENDING = 'dl-link-cho';
const DONE = 'dl-link-xong';
const KEEP = 20;
let memory: string[] = [];

function read(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, value);
  } catch {
    /* storage bị chặn: chỉ còn bản trong bộ nhớ */
  }
}

function handled(): string[] {
  try {
    const kept = JSON.parse(read(DONE) ?? '[]');
    return [...memory, ...(Array.isArray(kept) ? kept : [])];
  } catch {
    return memory;
  }
}

function setHandled(list: string[]): void {
  memory = [...new Set(list)].slice(-KEEP);
  write(DONE, JSON.stringify(memory));
}

export const pendingLink = (): string | null => read(PENDING);
export const holdLink = (hash: string): void => write(PENDING, hash);

export function finishLink(hash: string): void {
  setHandled([...handled(), hash]);
  if (pendingLink() === hash) write(PENDING, null);
}

/**
 * Link ở địa chỉ đang mở; null là địa chỉ không phải link. `stale`: lịch sử đưa lại một link đã xử
 * lý xong, coi như không có. Gọi nhiều lần cho cùng một mục thì ra cùng kết quả.
 */
export function linkInAddress(): { hash: string; stale: boolean } | null {
  const { hash } = window.location;
  if (!isShareHash(hash)) return null;
  if (window.history.state != null) return { hash, stale: handled().includes(hash) };
  setHandled(handled().filter((h) => h !== hash));
  // Đánh dấu mục này đã xem; `i: 0` đúng bằng giá trị `useRoute` hiểu khi chưa có state.
  window.history.replaceState({ dl: { i: 0 } }, '');
  return { hash, stale: false };
}
