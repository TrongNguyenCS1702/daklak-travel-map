/**
 * Nguồn của một điểm. Dữ liệu chỉ trang chi tiết cần (placeDetails.json) tải khi mở trang đó; service worker
 * giữ sẵn file nên mất sóng vẫn có.
 */
import { useEffect, useState } from 'react';
import type { Place } from '../../data/types';

type Details = Record<string, { sources: string[] }>;
/** Tải được một lần thì các trang sau hiện ngay, không chớp. */
let loaded: Details | null = null;

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

export default function PlaceSources({ place }: { place: Place }) {
  const [data, setData] = useState(loaded);
  const [failed, setFailed] = useState(false);
  const [retried, setRetried] = useState(false);
  const sources = place.sources ?? data?.[place.id]?.sources;
  useEffect(() => {
    if (sources || failed) return;
    let live = true;
    import('../../data/placeDetails.json').then(
      (m) => {
        loaded = m.default;
        if (live) setData(loaded);
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [!!sources, failed]);

  if (!sources) {
    return failed ? (
      <>
        <p role="alert" className="ct__phu">
          Chưa tải được nguồn.
        </p>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => {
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
  }
  return (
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
