import { useState } from 'react';
import MapView, { type MapViewProps } from '../../map/MapView';
import { focusSoon } from '../../lib/focusSoon';
import Icon from '../Icon';

export type MapStageProps = Omit<MapViewProps, 'onFallback'>;

/** Bản đồ, hoặc ô báo lỗi khi không dựng được. Danh sách điểm ở khu Khám phá vẫn dùng được. */
export default function MapStage(props: MapStageProps) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    setFailed(false);
    setAttempt((n) => n + 1);
    focusSoon('.home-btn');
  };
  return (
    <>
      {!failed && <MapView key={attempt} {...props} onFallback={() => setFailed(true)} />}
      <div className={failed ? 'maploi' : 'maploi maploi--an'}>
        {failed && <Icon name="kham-pha" size={30} />}
        <p role="status">{failed ? 'Chưa tải được bản đồ. Danh sách điểm, lịch và cẩm nang vẫn dùng được.' : ''}</p>
        {failed && (
          <button type="button" className="btn btn--ghost" onClick={retry}>
            Tải lại bản đồ
          </button>
        )}
      </div>
    </>
  );
}
