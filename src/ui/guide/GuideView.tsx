import { useEffect, useRef, useState } from 'react';
import { GUIDE, type GuideSection } from '../../content/guide';
import Icon from '../Icon';
import GuideSectionRow from './GuideSectionRow';
import { searchGuide } from './search';
import './guide.css';

const EMERGENCY = [
  { number: '113', label: 'Công an' },
  { number: '114', label: 'Cứu hoả' },
  { number: '115', label: 'Cấp cứu' },
];
const GROUPS = [
  { id: 'thuc-te', title: 'Thông tin cần cho chuyến đi' },
  { id: 'van-hoa', title: 'Văn hoá và ứng xử' },
] as const;

export interface GuideViewProps {
  sections?: GuideSection[];
  /** Mục đang mở theo địa chỉ (`#/cam-nang/<id>`), null là chỉ có danh sách. */
  sectionId: string | null;
  onSectionChange: (id: string | null) => void;
  onOpenPlace: (id: string) => void;
}

/** Chữ đang tìm được giữ trong phiên: rời khu rồi quay lại vẫn còn. */
const QUERY_KEY = 'dl-guide-query';
const savedQuery = (sections: GuideSection[], sectionId: string | null): string => {
  try {
    const query = window.sessionStorage.getItem(QUERY_KEY) ?? '';
    // Mở thẳng một mục mà câu tìm cũ giấu mất thì bỏ câu tìm.
    const hides = sectionId !== null && !searchGuide(sections, query).some((m) => m.section.id === sectionId);
    return hides ? '' : query;
  } catch {
    return '';
  }
};

export default function GuideView({ sections = GUIDE, sectionId, onSectionChange, onOpenPlace }: GuideViewProps) {
  const [query, setQuery] = useState(() => savedQuery(sections, sectionId));
  useEffect(() => {
    try {
      window.sessionStorage.setItem(QUERY_KEY, query);
    } catch {
      /* không lưu được thì thôi */
    }
  }, [query]);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const searching = query.trim() !== '';
  const matches = searchGuide(sections.filter((s) => s.sources.length > 0), query);
  // Chỉ khi địa chỉ đổi (kể cả lần đầu), không phải khi dòng hiện lại sau lúc tìm: đưa đầu mục lên trên,
  // vì mục vừa đóng phía trên làm trang xê đi.
  useEffect(() => {
    const rows = [...(root.current?.querySelectorAll<HTMLElement>('[data-section]') ?? [])];
    const row = rows.find((el) => el.dataset.section === sectionId);
    row?.querySelector<HTMLButtonElement>('h4 button')?.focus({ preventScroll: true });
    row?.scrollIntoView?.({ block: 'start' });
  }, [sectionId]);

  const clear = () => {
    setQuery('');
    input.current?.focus();
  };

  return (
    <div ref={root} className="cn">
      <h2 className="khu__ten" tabIndex={-1}>Cẩm nang</h2>
      <ul className="cn-goi" aria-label="Số khẩn cấp">
        {EMERGENCY.map((e) => (
          <li key={e.number}>
            <a href={`tel:${e.number}`}>
              <b>{e.number}</b> {e.label}
            </a>
          </li>
        ))}
      </ul>

      <div className="cn-tim">
        <Icon name="tim" size={20} />
        <input
          ref={input}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
          placeholder='Tìm trong cẩm nang, ví dụ "xang"'
          aria-label="Tìm trong cẩm nang"
          enterKeyHint="search"
        />
        {query && (
          <button type="button" onClick={clear} aria-label="Xoá chữ đang tìm">
            <Icon name="dong" size={20} />
          </button>
        )}
      </div>
      <p className="sr-only" role="status">
        {searching ? `${matches.length} mục khớp` : ''}
      </p>

      {GROUPS.map((group) => {
        const inGroup = matches.filter((m) => m.section.group === group.id);
        if (!inGroup.length) return null;
        return (
          <section key={group.id} className="cn-nhom">
            <h3>{group.title}</h3>
            {inGroup.map(({ section, line }) => (
              <GuideSectionRow
                key={section.id}
                section={section}
                open={section.id === sectionId}
                query={query}
                line={line}
                onToggle={() => onSectionChange(section.id === sectionId ? null : section.id)}
                onOpenPlace={onOpenPlace}
              />
            ))}
          </section>
        );
      })}

      {searching && !matches.length && (
        <div className="cn-trong">
          <p>Không có mục nào nói về “{query.trim()}”. Thử từ ngắn hơn, ví dụ "xe" hoặc "ca phe".</p>
          <button type="button" className="btn btn--ghost" onClick={clear}>
            Xoá tìm kiếm
          </button>
        </div>
      )}
    </div>
  );
}
