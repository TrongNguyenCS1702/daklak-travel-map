import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Category } from '../../data/types';
import Icon from '../Icon';

export const CATEGORY_LABEL: Record<Category, string> = {
  'thien-nhien': 'Thiên nhiên',
  'buon-lang': 'Buôn làng',
  'an-uong': 'Ăn uống',
  'ca-phe': 'Cà phê',
  'luu-tru': 'Chỗ ngủ',
};

export interface SearchBoxProps {
  query: string;
  onQuery: (q: string) => void;
  /** Điện thoại: ô tìm nổi trên bản đồ, ngoài tấm kéo. */
  floating: boolean;
}

export function SearchBox({ query, onQuery, floating }: SearchBoxProps) {
  const anchor = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [host, setHost] = useState<Element | null>(null);
  useLayoutEffect(() => {
    const main = floating ? anchor.current?.closest('.khung__chinh') : null;
    setHost(main?.querySelector(':scope > .khung__tim') ?? main ?? null);
  }, [floating]);

  const box = (
    <label className={`tim ${host ? 'tim--noi' : 'tim--vien'}`} data-nodrag>
      <Icon name="tim" size={22} />
      <input
        ref={input}
        type="search"
        aria-label="Tìm điểm"
        placeholder={'Tìm điểm, ví dụ "ho lak"'}
        autoComplete="off"
        enterKeyHint="search"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') onQuery('');
        }}
      />
      {query && (
        <button
          type="button"
          className="tim__xoa"
          aria-label="Xoá chữ đang tìm"
          onClick={() => {
            onQuery('');
            input.current?.focus();
          }}
        >
          <Icon name="dong" size={20} />
        </button>
      )}
    </label>
  );
  return (
    <>
      <span ref={anchor} hidden />
      {host ? createPortal(box, host) : box}
    </>
  );
}
