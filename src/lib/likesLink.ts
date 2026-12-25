/**
 * Danh sách tim trong link `#t=`. Nội dung trước khi mã hoá: `1`, tên (có thể trống), các id cách nhau
 * bằng dấu phẩy, mỗi phần một dòng. Gọn hơn JSON để link ngắn.
 */
import { cleanName, makeLikes, MAX_LIKES, type Likes } from './likes';
import { fromBase64Url, toBase64Url } from './shareCodec';

/** Dư chỗ cho 200 id dài; dài hơn thì không phải link của trang này. */
const MAX_CODE = 16_000;

export const isLikesHash = (hash: string): boolean => hash.startsWith('#t=');

export function encodeLikes(l: Likes): string {
  const name = cleanName(l.name?.trim())?.trim() ?? '';
  return toBase64Url(`1\n${name}\n${l.ids.slice(0, MAX_LIKES).join(',')}`);
}

/** `code` là phần sau `#t=`. Trả về null nếu không phải mã danh sách tim; không bao giờ ném lỗi. */
export function decodeLikes(code: string, known: Set<string>): Likes | null {
  if (typeof code !== 'string' || code.length > MAX_CODE) return null;
  try {
    const parts = fromBase64Url(code).split('\n');
    if (parts.length !== 3 || parts[0] !== '1') return null;
    return makeLikes(parts[2].split(','), cleanName(parts[1].trim())?.trim(), known);
  } catch {
    return null;
  }
}
