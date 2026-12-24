import { useEffect, useRef } from 'react';
import type { GuideSection } from '../../content/guide';
import Icon from '../Icon';
import DriveChart from './DriveChart';
import GuideBlocks from './GuideBlocks';
import { GuidePhotos, GuideSources } from './GuideExtras';
import Highlight from './Highlight';
import SectionIcon from './SectionIcon';

export interface GuideSectionRowProps {
  section: GuideSection;
  open: boolean;
  query: string;
  /** Dòng trong bài khớp câu tìm. */
  line: string | null;
  onToggle: () => void;
  onOpenPlace: (id: string) => void;
}

export default function GuideSectionRow({ section, open, query, line, onToggle, onOpenPlace }: GuideSectionRowProps) {
  const root = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = `cn-${section.id}`;

  // Mở bằng địa chỉ hay bằng bấm đều đưa đầu mục lên trên, vì mục vừa đóng phía trên làm trang xê đi.
  useEffect(() => {
    if (!open) return;
    button.current?.focus({ preventScroll: true });
    root.current?.scrollIntoView?.({ block: 'start' });
  }, [open]);

  return (
    <article ref={root} className="cn-muc" data-section={section.id} aria-current={open ? 'true' : undefined}>
      <h4>
        <button ref={button} type="button" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
          <SectionIcon id={section.id} />
          <span className="cn-muc__chu">
            <span className="cn-muc__ten">
              <Highlight text={section.title} query={query} />
            </span>
            <span className="cn-muc__tom">
              <Highlight text={section.summary} query={query} />
            </span>
            {line && (
              <span className="cn-khop">
                <Highlight text={line} query={query} />
              </span>
            )}
          </span>
          <Icon name={open ? 'len' : 'xuong'} />
        </button>
      </h4>
      <div id={panelId} className="cn-muc__than" hidden={!open}>
        {open && (
          <>
            {section.photos && <GuidePhotos photos={section.photos} />}
            {section.id === 'di-lai' && <DriveChart />}
            <GuideBlocks blocks={section.blocks} onOpenPlace={onOpenPlace} />
            <GuideSources sources={section.sources} />
          </>
        )}
      </div>
    </article>
  );
}
