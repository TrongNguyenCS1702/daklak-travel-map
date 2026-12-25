import { useState } from 'react';
import type { Photo, Place } from '../../data/types';
import { photoSrcSet } from '../../lib/photoSrc';
import { sceneOf } from './scenes';

const SIZES = { card: { width: 290, height: 174 }, hero: { width: 464, height: 286 } };
/** Bề rộng ảnh hiện ra theo CSS, để trình duyệt chọn file nhỏ vừa đủ. */
const SHOWN = {
  card: '(min-width: 1200px) 210px, (min-width: 900px) 356px, (min-width: 600px) 50vw, min(290px, 80vw)',
  hero: '(min-width: 900px) 464px, 100vw',
};

export interface PlacePhotoProps {
  place: Place;
  variant: keyof typeof SIZES;
  photo?: Photo;
  /** Ảnh không tải được, đã đổi sang hình thay thế. */
  onBroken?: () => void;
  /** Nằm ngay trên màn đầu tiên: tải luôn, ưu tiên cao. */
  eager?: boolean;
  /** Khi CSS hiện ảnh ở cỡ khác mặc định (ảnh nhỏ trong lịch). */
  sizes?: string;
}

/**
 * Chỗ duy nhất chọn file ảnh cho giao diện. Thẻ có tên ngay bên dưới nên
 * ảnh trên thẻ là trang trí; ảnh ở trang chi tiết mang mô tả riêng.
 */
export default function PlacePhoto({ place, variant, photo = place.photos[0], onBroken, eager, sizes }: PlacePhotoProps) {
  const [broken, setBroken] = useState<string | null>(null);
  const hero = variant === 'hero';
  if (!photo || broken === photo.src) {
    return (
      <>
        <span className={`anh anh--thay anh--${variant}`}>
          <svg viewBox="0 0 464 280" preserveAspectRatio={hero ? 'xMidYMax slice' : 'xMidYMid slice'} aria-hidden="true">
            <use href={`#hinh-${sceneOf(place)}`} />
          </svg>
        </span>
        {/* Trang chi tiết: ghi ở chỗ ghi công ảnh. */}
        {hero && (
          <span className="anh__gc">
            <span>Hình vẽ minh hoạ.</span> <span>Chưa có ảnh</span>
          </span>
        )}
      </>
    );
  }
  return (
    <img
      className={`anh anh--${variant}`}
      // `sizes` và `srcSet` đứng trước `src` để trình duyệt không tải nhầm ảnh gốc.
      sizes={sizes ?? SHOWN[variant]}
      srcSet={photoSrcSet(photo.src)}
      src={photo.src}
      alt={hero ? (photo.alt ?? place.name) : ''}
      {...SIZES[variant]}
      loading={eager ? 'eager' : 'lazy'}
      // React 18 chỉ nhận tên viết thường.
      {...(eager ? { fetchpriority: 'high' } : {})}
      decoding="async"
      draggable={false}
      onError={() => {
        setBroken(photo.src);
        onBroken?.();
      }}
    />
  );
}
