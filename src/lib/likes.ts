/** Danh sách điểm đã thả tim. Hàm thuần: nơi gọi đưa vào tập id địa điểm đang hiện (`known`). */
export interface Likes { v: 1; name?: string; ids: string[] }

export const LIKES_KEY = 'dl-tim-v1';
export const MAX_LIKES = 200;
export const MAX_NAME = 30;

// Ký tự điều khiển và ký tự đảo chiều chữ: tên đến từ link người khác gửi.
const UNSAFE = /[\p{Cc}\u061C\u200E\u200F\u2028\u2029\u202A-\u202E\u2066-\u2069]/gu;

/** Không cắt khoảng trắng hai đầu để còn gõ tiếp được trong ô nhập; chỉ toàn trắng thì coi như không có. */
export function cleanName(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const name = Array.from(raw.replace(UNSAFE, '')).slice(0, MAX_NAME).join('');
  return name.trim() ? name : undefined;
}

/** Dựng danh sách sạch từ dữ liệu không tin cậy: id lạ và id lặp bị bỏ im lặng. */
export function makeLikes(ids: unknown[], name: unknown, known: Set<string>): Likes {
  const kept = ids.slice(0, MAX_LIKES).filter((id): id is string => typeof id === 'string' && known.has(id));
  const clean = cleanName(name);
  return { v: 1, ...(clean !== undefined && { name: clean }), ids: [...new Set(kept)] };
}

export function readLikes(raw: string | null, known: Set<string>): Likes {
  try {
    const o = JSON.parse(raw ?? 'null');
    if (o?.v === 1 && Array.isArray(o.ids)) return makeLikes(o.ids, o.name, known);
  } catch {
    /* hỏng thì coi như chưa thả tim */
  }
  return { v: 1, ids: [] };
}

export function toggleLike(l: Likes, id: string): Likes {
  if (l.ids.includes(id)) return { ...l, ids: l.ids.filter((x) => x !== id) };
  return l.ids.length >= MAX_LIKES ? l : { ...l, ids: [...l.ids, id] };
}

export function compareLikes(mine: Likes, theirs: Likes): { both: string[]; onlyMine: string[]; onlyTheirs: string[] } {
  const a = new Set(mine.ids);
  const b = new Set(theirs.ids);
  return {
    both: mine.ids.filter((id) => b.has(id)),
    onlyMine: mine.ids.filter((id) => !b.has(id)),
    onlyTheirs: theirs.ids.filter((id) => !a.has(id)),
  };
}
