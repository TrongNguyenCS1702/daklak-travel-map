/** Gửi link danh sách tim: bảng chia sẻ của máy, không có thì chép link. */
import type { Likes } from './likes';
import { encodeLikes } from './likesLink';

export const likesUrl = (likes: Likes): string =>
  `${window.location.origin}${window.location.pathname}#t=${encodeLikes(likes)}`;

/** `huy`: người dùng đóng bảng chia sẻ. `loi`: không chép được, nơi gọi tự bày link ra. */
export async function shareLikes(likes: Likes): Promise<'chia' | 'chep' | 'huy' | 'loi'> {
  const url = likesUrl(likes);
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Điểm muốn đi ở Đắk Lắk', url });
      return 'chia';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'huy';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'chep';
  } catch {
    return 'loi';
  }
}
