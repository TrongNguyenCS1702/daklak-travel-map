/** Danh sách tim lưu trên máy, mọi component và mọi tab thấy cùng một bản. Không cần provider. */
import { useSyncExternalStore } from 'react';
import { VISIBLE_PLACES } from '../data/places';
import { cleanName, LIKES_KEY, readLikes, toggleLike, type Likes } from './likes';

// Điểm ẩn không thả tim được.
const KNOWN = new Set(VISIBLE_PLACES.map((p) => p.id));
const listeners = new Set<() => void>();
/** Bản chưa lưu được (chế độ riêng tư, đầy bộ nhớ): giữ cho lần mở này. */
let unsaved: string | null = null;
let cache: { raw: string | null; likes: Likes } | null = null;

function stored(): string | null {
  if (unsaved !== null) return unsaved;
  try {
    return window.localStorage.getItem(LIKES_KEY);
  } catch {
    return null;
  }
}

/** Cùng nội dung thì trả đúng đối tượng cũ, để React không vẽ lại mãi. */
function current(): Likes {
  const raw = stored();
  if (!cache || cache.raw !== raw) cache = { raw, likes: readLikes(raw, KNOWN) };
  return cache.likes;
}

const notify = () => listeners.forEach((tell) => tell());

function save(likes: Likes): void {
  const raw = JSON.stringify(likes);
  try {
    window.localStorage.setItem(LIKES_KEY, raw);
    unsaved = null;
  } catch {
    unsaved = raw;
  }
  notify();
}

function onStorage(e: StorageEvent): void {
  if (e.key !== LIKES_KEY && e.key !== null) return;
  unsaved = null;
  notify();
}

function subscribe(tell: () => void) {
  if (!listeners.size) window.addEventListener('storage', onStorage);
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
    if (!listeners.size) window.removeEventListener('storage', onStorage);
  };
}

/** Id lạ hay điểm ẩn thì bỏ qua, không lưu. */
const toggle = (id: string) => {
  if (KNOWN.has(id)) save(toggleLike(current(), id));
};

function setName(text: string): void {
  const { ids } = current();
  const name = cleanName(text);
  save({ v: 1, ...(name !== undefined && { name }), ids });
}

export function useLikes(): { likes: Likes; toggle: (id: string) => void; setName: (name: string) => void } {
  return { likes: useSyncExternalStore(subscribe, current), toggle, setName };
}
