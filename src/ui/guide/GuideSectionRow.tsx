import type { GuideSection } from '../../content/guide';
import Icon from '../Icon';
import DriveChart from './DriveChart';
import GuideBlocks from './GuideBlocks';
import { GuidePhotos, GuideSources } from './GuideExtras';
import Highlight from './Highlight';
import SectionIcon from './SectionIcon';
import StayByPrice from './StayByPrice';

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
  const panelId = `cn-${section.id}`;

  return (
    <article className="cn-muc" data-section={section.id} aria-current={open ? 'true' : undefined}>
      <h4>
        <button type="button" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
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
            {section.id === 'ngu-o-dau' && <StayByPrice onOpenPlace={onOpenPlace} />}
            <GuideBlocks blocks={section.blocks} onOpenPlace={onOpenPlace} questions={section.id === 'hoi-nhanh'} query={query} />
            <GuideSources sources={section.sources} dated={section.blocks.some((b) => 'items' in b && b.items.some((i) => i.checkedAt))} />
          </>
        )}
      </div>
    </article>
  );
}
