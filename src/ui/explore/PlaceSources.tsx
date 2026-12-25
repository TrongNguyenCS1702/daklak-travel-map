/** Ngày kiểm tra và nguồn của một điểm, kèm nút thử lại khi file dữ liệu chi tiết không tải được. */
import { useEffect, useRef, useState } from 'react';
import type { Place } from '../../data/types';
import { loadPlaceDetails, usePlaceDetails } from './placeDetails';

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

const viDate = (iso: string) => iso.split('-').reverse().join('/');

export default function PlaceSources({ place }: { place: Place }) {
  const data = usePlaceDetails();
  const [failed, setFailed] = useState(false);
  const [retried, setRetried] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const sources = place.sources ?? data?.[place.id]?.sources;
  useEffect(() => {
    if (sources || failed) return;
    let live = true;
    loadPlaceDetails().catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [!!sources, failed]);

  let body;
  if (!sources) {
    body = failed ? (
      <>
        <p role="alert" className="ct__phu">
          Chưa tải được nguồn.
        </p>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => {
            heading.current?.focus({ preventScroll: true });
            setRetried(true);
            setFailed(false);
          }}
        >
          Thử lại
        </button>
        {/* Có trình duyệt nhớ luôn lần tải hỏng (xem lazyPanel): chỉ tải lại trang mới lấy được file. */}
        {retried && navigator.onLine && (
          <button type="button" className="btn btn--ghost" onClick={() => window.location.reload()}>
            Tải lại trang
          </button>
        )}
      </>
    ) : (
      <p className="ct__phu" role="status">
        Đang mở…
      </p>
    );
  } else {
    body = (
      <ul className="ct__nguon">
        {sources.map((s) => (
          <li key={s}>
            <a className="ct__lien" href={s} target="_blank" rel="noreferrer noopener">
              {host(s)}
            </a>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <>
      <h3 ref={heading} tabIndex={-1}>
        Nguồn
      </h3>
      <p className="ct__phu">Kiểm tra ngày {viDate(place.verifiedAt)}</p>
      {body}
    </>
  );
}
