import type { ReactNode } from 'react';

/** In đậm **chữ** trong một dòng. */
export function renderInline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  );
}

/** Markdown tối giản: đoạn văn, gạch đầu dòng "- ", **đậm**. Không có HTML thô nên an toàn. */
export function renderMarkdown(body: string): ReactNode[] {
  return body
    .trim()
    .split(/\n\s*\n/)
    .map((block, i) => {
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.length && lines.every((l) => l.startsWith('- '))) {
        return (
          <ul key={i}>
            {lines.map((l, j) => (
              <li key={j}>{renderInline(l.slice(2))}</li>
            ))}
          </ul>
        );
      }
      // Khối trộn: đoạn dẫn + bullet liền nhau.
      const firstBullet = lines.findIndex((l) => l.startsWith('- '));
      if (firstBullet > 0) {
        return (
          <div key={i}>
            <p>{renderInline(lines.slice(0, firstBullet).join(' '))}</p>
            <ul>
              {lines.slice(firstBullet).map((l, j) => (
                <li key={j}>{renderInline(l.replace(/^- /, ''))}</li>
              ))}
            </ul>
          </div>
        );
      }
      return <p key={i}>{renderInline(lines.join(' '))}</p>;
    });
}
