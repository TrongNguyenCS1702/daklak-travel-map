/** Ngày kiểm tra và nguồn của một điểm, kèm nút thử lại khi file dữ liệu chi tiết không tải được. */
import { useEffect, useId, useRef, useState } from 'react';
import type { Place } from '../../data/types';
import Icon from '../Icon';
import { loadPlaceDetails, usePlaceDetails } from './placeDetails';

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

/** Phần phân biệt hai trang của cùng một nơi: đoạn cuối đường dẫn. */
const pageName = (url: string) => {
  try {
    return decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).pop() ?? 'trang chủ');
  } catch {
    return url;
  }
};

function byHost(sources: string[]): [string, string[]][] {
  const groups = new Map<string, string[]>();
  for (const s of sources) groups.set(host(s), [...(groups.get(host(s)) ?? []), s]);
  return [...groups];
}

function SourceLink({ url, text }: { url: string; text: string }) {
  return (
    <a className="ct__lien" href={url} target="_blank" rel="noreferrer noopener">
      {text}
    </a>
  );
}

const viDate = (iso: string) => iso.split('-').reverse().join('/');

export default function PlaceSources({ place }: { place: Place }) {
  const data = usePlaceDetails();
  const [failed, setFailed] = useState(false);
  const [retried, setRetried] = useState(false);
  /** Danh sách gập sẵn: chỉ ai cần kiểm chứng mới mở. */
  const [open, setOpen] = useState(false);
  const list = useId();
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
      <ul className="ct__nguon" id={list} hidden={!open}>
        {byHost(sources).map(([site, urls]) =>
          urls.length === 1 ? (
            <li key={site}>
              <SourceLink url={urls[0]} text={site} />
            </li>
          ) : (
            <li key={site}>
              <details className="ct__nhom">
                <summary>{`${site} (${urls.length} trang)`}</summary>
                <ul>
                  {urls.map((url) => (
                    <li key={url}>
                      <SourceLink url={url} text={pageName(url)} />
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ),
        )}
      </ul>
    );
  }
  return (
    <>
      <h3 ref={heading} tabIndex={-1}>
        {sources ? (
          <button type="button" className="ct__gap" aria-expanded={open} aria-controls={list} onClick={() => setOpen(!open)}>
            Nguồn ({sources.length})
            <Icon name={open ? 'len' : 'xuong'} size={20} />
          </button>
        ) : (
          'Nguồn'
        )}
      </h3>
      <p className="ct__phu">Kiểm tra ngày {viDate(place.verifiedAt)}</p>
      {body}
    </>
  );
}
