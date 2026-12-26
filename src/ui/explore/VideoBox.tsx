/**
 * Video đã duyệt của một điểm. Danh sách nằm ở file riêng, tải khi mở trang chi tiết.
 * Trước khi bấm không có yêu cầu nào tới YouTube, kể cả ảnh bìa.
 */
import { useEffect, useState } from 'react';
import { useOnline } from '../../offline/useOnline';

interface Video {
  id: string;
  title: string;
  channel: string;
}

/** Tải được một lần thì trang sau có khối video ngay: chỗ cuộn khôi phục không bị đẩy lệch. */
let loaded: Record<string, Video> | null = null;

export default function VideoBox({ placeId }: { placeId: string }) {
  const [video, setVideo] = useState<Video | null>(() => loaded?.[placeId] ?? null);
  const [playing, setPlaying] = useState(false);
  const online = useOnline();
  useEffect(() => {
    let live = true;
    import('../../data/videos.json').then(
      (m) => {
        loaded = m.default as Record<string, Video>;
        if (live) setVideo(loaded[placeId] ?? null);
      },
      () => {}, // mất mạng trước khi tải được danh sách: bỏ khối này
    );
    return () => {
      live = false;
    };
  }, [placeId]);
  if (!video) return null;
  return (
    <>
      <h3>Video</h3>
      {playing ? (
        <iframe
          className="ct__video"
          src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&playsinline=1`}
          title={video.title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          // YouTube đòi biết trang nào nhúng, không có thì báo lỗi phát.
          referrerPolicy="strict-origin-when-cross-origin"
          ref={(frame) => frame?.focus({ preventScroll: true })}
        />
      ) : online ? (
        <button type="button" className="ct__video ct__xem" aria-label={`Xem video: ${video.title}`} onClick={() => setPlaying(true)}>
          <svg viewBox="0 0 24 24" width="48" height="48" aria-hidden="true">
            <circle cx="12" cy="12" r="11" fill="currentColor" opacity=".18" />
            <path d="M9.5 7.5v9l7.5-4.5z" fill="currentColor" />
          </svg>
          <b>{video.title}</b>
        </button>
      ) : (
        <p className="ct__video ct__xem">Cần mạng để xem video</p>
      )}
      <p className="ct__kenh">
        <span>Kênh {video.channel}.</span>
        <a className="ct__lien" href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noreferrer noopener">
          Mở trên YouTube
        </a>
      </p>
    </>
  );
}
