import GuideView, { type GuideViewProps } from '../guide/GuideView';
import './wide.css';

export type GuideAreaProps = Omit<GuideViewProps, 'sections'>;

/** Khu Cẩm nang: trang cuộn thường. */
export default function GuideArea(props: GuideAreaProps) {
  return (
    <div className="khu">
      <div className="khu__cuon khu__trang">
        <GuideView {...props} />
      </div>
    </div>
  );
}
