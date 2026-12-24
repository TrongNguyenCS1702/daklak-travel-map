/** Câu giới thiệu ở lần đầu: đóng rồi thì nhớ. */
const KEY = 'dl-gioi-thieu';

export function introClosed(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

export function closeIntro(): void {
  try {
    window.localStorage.setItem(KEY, '1');
  } catch {
    /* storage bị chặn: lần sau hiện lại */
  }
}
