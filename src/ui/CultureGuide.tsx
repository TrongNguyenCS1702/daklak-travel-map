import { useEffect, useRef } from 'react';
import { CULTURE } from '../content/culture';
import type { CultureSectionId } from '../data/types';
import { renderMarkdown } from './miniMarkdown';
import './culture.css';

export interface CultureSection {
  id: CultureSectionId;
  title: string;
  body: string;
  sources: string[];
}

export interface CultureGuideProps {
  sections?: CultureSection[];
  openId?: CultureSectionId | null;
  /** Có: mở dạng hộp thoại. Không: là một trang cuộn thường (khu Cẩm nang). */
  onClose?: () => void;
}

export default function CultureGuide({ sections = CULTURE, openId = null, onClose }: CultureGuideProps) {
  const refs = useRef<Record<string, HTMLElement | null>>({});
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const el = openId ? refs.current[openId] : null;
    if (el) el.scrollIntoView?.({ behavior: 'auto', block: 'start' });
    else closeRef.current?.focus();
  }, [openId]);

  return (
    <div
      className={`culture${onClose ? '' : ' culture--trang'}`}
      {...(onClose && { role: 'dialog', 'aria-modal': true })}
      aria-label={onClose && 'Đọc trước về văn hóa'}
      onKeyDown={(e) => e.key === 'Escape' && onClose?.()}
    >
      <header className="culture__head">
        <div>
          <h2>Đọc trước về văn hóa</h2>
          <p>Khoảng 5 phút đọc, đủ để vào buôn một cách tử tế.</p>
        </div>
        {onClose && (
          <button ref={closeRef} type="button" className="culture__close" onClick={onClose} aria-label="Đóng phần văn hóa">
            ✕
          </button>
        )}
      </header>
      <div className="culture__scroll">
        <nav className="culture__toc" aria-label="Mục lục">
          {sections.map((s) => (
            <a key={s.id} href={`#culture-${s.id}`} onClick={(e) => { e.preventDefault(); refs.current[s.id]?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); }}>
              {s.title}
            </a>
          ))}
        </nav>
        {sections.map((s) => (
          <article
            key={s.id}
            id={`culture-${s.id}`}
            ref={(el) => { refs.current[s.id] = el; }}
            className={`culture__section${openId === s.id ? ' is-highlighted' : ''}`}
            aria-current={openId === s.id ? 'true' : undefined}
            data-section={s.id}
          >
            <h3>{s.title}</h3>
            <div className="culture__body">{renderMarkdown(s.body)}</div>
            <div className="culture__sources">
              <h4>Nguồn</h4>
              <ul>
                {s.sources.map((src) => (
                  <li key={src}>
                    {/^https?:\/\//.test(src) ? (
                      <a href={src} target="_blank" rel="noreferrer noopener">{src.replace(/^https?:\/\/(www\.)?/, '')}</a>
                    ) : (
                      src
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
