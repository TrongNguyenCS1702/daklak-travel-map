/**
 * Video đã duyệt của một điểm (TikTok, YouTube). Danh sách nằm ở file riêng, tải khi mở trang chi tiết.
 * Trước khi bấm không có yêu cầu nào tới TikTok hay YouTube, kể cả ảnh bìa.
 */
import { useEffect, useRef, useState } from 'react';
import { useOnline } from '../../offline/useOnline';
import { day } from '../guide/day';

type Video =
  | { nguon?: undefined; id: string; title: string; channel: string }
  | { nguon: 'tiktok'; id: string; user: string; title: string; postedAt: string };

/** Một điểm có một video hoặc một mảng. */
type Videos = Record<string, Video | Video[]>;

/** Tải được một lần thì trang sau có khối video ngay: chỗ cuộn khôi phục không bị đẩy lệch. */
let loaded: Videos | null = null;

/** TikTok đứng trước. */
const listOf = (all: Videos | null, id: string): Video[] =>
  [all?.[id] ?? []].flat().sort((a, b) => Number(!a.nguon) - Number(!b.nguon));

function Frame({ video }: { video: Video }) {
  const tiktok = video.nguon === 'tiktok';
  const frame = useRef<HTMLIFrameElement>(null);
  // Một lần lúc bắt đầu phát; trang vẽ lại thì không giành tiêu điểm nữa.
  useEffect(() => frame.current?.focus({ preventScroll: true }), []);
  return (
    <iframe
      ref={frame}
      className={`ct__video${tiktok ? ' ct__video--doc' : ''}`}
      src={
        tiktok
          ? `https://www.tiktok.com/player/v1/${video.id}?autoplay=1&rel=0&description=0&music_info=0`
          : `https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&playsinline=1`
      }
      title={video.title}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      // YouTube đòi biết trang nào nhúng, không có thì báo lỗi phát.
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}

export default function VideoBox({ placeId }: { placeId: string }) {
  const [videos, setVideos] = useState(() => listOf(loaded, placeId));
  const [playing, setPlaying] = useState<string | null>(null);
  const online = useOnline();
  useEffect(() => {
    let live = true;
    import('../../data/videos.json').then(
      (m) => {
        loaded = m.default as unknown as Videos;
        if (live) setVideos(listOf(loaded, placeId));
      },
      () => {}, // mất mạng trước khi tải được danh sách: bỏ khối này
    );
    return () => {
      live = false;
    };
  }, [placeId]);
  if (!videos.length) return null;
  return (
    <>
      <h3>Video</h3>
      {videos.map((video) => {
        const tiktok = video.nguon === 'tiktok';
        // Ô TikTok chưa bấm thì thấp, kẻo khung dọc đẩy hết phần còn lại xuống.
        const tile = `ct__video ct__xem${tiktok ? ' ct__xem--thap' : ''}`;
        return (
          <div key={video.id}>
            {playing === video.id ? (
              <Frame video={video} />
            ) : online ? (
              <button type="button" className={tile} aria-label={`Xem video: ${video.title}`} onClick={() => setPlaying(video.id)}>
                <svg viewBox="0 0 24 24" width="48" height="48" aria-hidden="true">
                  <circle cx="12" cy="12" r="11" fill="currentColor" opacity=".18" />
                  <path d="M9.5 7.5v9l7.5-4.5z" fill="currentColor" />
                </svg>
                <b>{video.title}</b>
              </button>
            ) : (
              <p className={tile}>Cần mạng để xem video</p>
            )}
            <p className="ct__kenh">
              <span>
                {video.nguon === 'tiktok' ? `@${video.user} trên TikTok, đăng ${day(video.postedAt.slice(0, 10))}.` : `Kênh ${video.channel}.`}
              </span>
              <a
                className="ct__lien"
                href={
                  video.nguon === 'tiktok'
                    ? `https://www.tiktok.com/@${video.user}/video/${video.id}`
                    : `https://www.youtube.com/watch?v=${video.id}`
                }
                target="_blank"
                rel="noreferrer noopener"
              >
                Mở trên {tiktok ? 'TikTok' : 'YouTube'}
              </a>
            </p>
          </div>
        );
      })}
    </>
  );
}
