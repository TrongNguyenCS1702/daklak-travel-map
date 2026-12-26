import { useId, type ReactNode } from 'react';
import Icon from '../Icon';
import type { FoldId } from './folds';

interface Props {
  id: FoldId;
  title: string;
  /** Dòng cạnh tiêu đề, đóng hay mở đều thấy. */
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

export default function Fold({ id, title, summary, open, onToggle, children }: Props) {
  const heading = useId();
  const panel = useId();
  return (
    <section aria-labelledby={heading} data-fold={id}>
      <div className="cbi-tieu">
        <h3 id={heading}>
          <button type="button" aria-expanded={open} aria-controls={panel} onClick={onToggle}>
            {title}
            <Icon name={open ? 'len' : 'xuong'} size={20} />
          </button>
        </h3>
        <span>{summary}</span>
      </div>
      <div id={panel} hidden={!open}>
        {children}
      </div>
    </section>
  );
}
