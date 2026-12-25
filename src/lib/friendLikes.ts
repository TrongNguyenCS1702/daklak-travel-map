/** Danh sách tim người khác gửi: giữ cho lần mở trang này, không đụng tim của mình. */
import { readLikes, type Likes } from './likes';

export const FRIEND_KEY = 'dl-tim-ban';

export function readFriend(known: Set<string>): Likes | null {
  try {
    const got = readLikes(window.sessionStorage.getItem(FRIEND_KEY), known);
    return got.ids.length ? got : null;
  } catch {
    return null;
  }
}

export function keepFriend(likes: Likes): void {
  try {
    window.sessionStorage.setItem(FRIEND_KEY, JSON.stringify(likes));
  } catch {
    /* chế độ riêng tư: vẫn còn trong bộ nhớ của trang */
  }
}
