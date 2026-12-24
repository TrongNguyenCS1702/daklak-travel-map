/**
 * Chỗ duy nhất quyết định bố cục. JS đọc ở đây, CSS đọc hai thuộc tính trên `<html>` mà
 * `useShellSheet` ghi ra (`data-cot`, `data-ngang`), nên hai bên không lệch nhau được.
 * `tam`: điện thoại dọc, tấm kéo. `cot`: hai cột. `ngang`: hai cột cho điện thoại nằm ngang, thanh bên gọn.
 */
export type Layout = 'tam' | 'cot' | 'ngang';

export const SHORT_QUERY = '(min-width: 600px) and (max-height: 500px)';
export const COLUMNS_QUERY = `(min-width: 900px), ${SHORT_QUERY}`;
export const LAYOUT_QUERIES = [COLUMNS_QUERY, SHORT_QUERY];

const matches = (query: string) => typeof window.matchMedia === 'function' && window.matchMedia(query).matches;

export const readLayout = (): Layout => (matches(SHORT_QUERY) ? 'ngang' : matches(COLUMNS_QUERY) ? 'cot' : 'tam');

export function markLayout(layout: Layout) {
  const root = document.documentElement;
  root.dataset.boCuc = layout;
  root.toggleAttribute('data-cot', layout !== 'tam');
  root.toggleAttribute('data-ngang', layout === 'ngang');
}
