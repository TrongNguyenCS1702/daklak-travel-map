import type { CultureSectionId } from '../../data/types';
import CultureGuide from '../CultureGuide';

export interface GuideAreaProps {
  /** Mục trong địa chỉ (`#/cam-nang/<id>`), null là đầu trang. */
  sectionId: CultureSectionId | null;
}

/** Khu Cẩm nang: trang cuộn thường. */
export default function GuideArea({ sectionId }: GuideAreaProps) {
  return (
    <div className="khu">
      <CultureGuide openId={sectionId} />
    </div>
  );
}
