/**
 * Video đã duyệt của một điểm (TikTok, YouTube). Danh sách nằm ở file riêng, tải khi mở trang chi tiết.
 * Trước khi bấm không có yêu cầu nào tới TikTok hay YouTube, kể cả ảnh bìa.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import videoOnly from 'virtual:video-thay-anh';
import { useOnline } from '../../offline/useOnline';
import { day } from '../guide/day';

export type Video =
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

const ONLY_VIDEO = new Set(videoOnly);
/** Điểm không có ảnh mà có video: khối video đứng ở chỗ của ảnh. */
export const videoInsteadOfPhoto = (placeId: string): boolean => ONLY_VIDEO.has(placeId);

/** Video của một điểm, tải khi mở trang: null là đang tải; không có, hay mất mạng trước khi tải được, thì rỗng. */
export function useVideos(placeId: string): Video[] | null {
  const [all, setAll] = useState<Videos | null>(loaded);
  useEffect(() => {
    let live = true;
    import('../../data/videos.json').then(
      (m) => {
        loaded = m.default as unknown as Videos;
        if (live) setAll(loaded);
      },
      () => live && setAll((now) => now ?? {}),
    );
    return () => {
      live = false;
    };
  }, []);
  return useMemo(() => all && listOf(all, placeId), [all, placeId]);
}

export interface VideoListProps {
  videos: Video[];
  /** Mỗi lúc chỉ một video chạy trong cả trang. */
  playing: string | null;
  onPlay: (id: string) => void;
  /** Đứng ở chỗ của ảnh đầu trang: ô lớn. */
  hero?: boolean;
}

export function VideoList({ videos, playing, onPlay, hero }: VideoListProps) {
  const online = useOnline();
  return (
    <>
      {videos.map((video) => {
        const tiktok = video.nguon === 'tiktok';
        // Ô TikTok chưa bấm thì thấp, kẻo khung dọc đẩy hết phần còn lại xuống.
        const tile = `ct__video ct__xem${hero ? ' ct__xem--dau' : tiktok ? ' ct__xem--thap' : ''}`;
        return (
          <div key={video.id}>
            {playing === video.id ? (
              <Frame video={video} />
            ) : online ? (
              <button type="button" className={tile} aria-label={`Xem video: ${video.title}`} onClick={() => onPlay(video.id)}>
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

/** Khối video dưới tên điểm. `title` đổi khi video đầu đã đứng ở chỗ của ảnh. */
export default function VideoBox({ title = 'Video', ...list }: VideoListProps & { title?: string }) {
  if (!list.videos.length) return null;
  return (
    <>
      <h3>{title}</h3>
      <VideoList {...list} />
    </>
  );
}
