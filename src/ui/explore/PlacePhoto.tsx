import { useState } from 'react';
import type { Photo, Place } from '../../data/types';
import { photoSrcSet } from '../../lib/photoSrc';
import Icon from '../Icon';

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

/** Hình thay thế: nền màu loại, đường đồng mức, vị trí vòng sinh từ id. */
function Contours({ place }: { place: Place }) {
  const seed = Array.from(place.id).reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
  const x = 80 + (seed % 140);
  const y = 30 + (seed % 90);
  return (
    <svg viewBox="0 0 290 174" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke="#fff" strokeOpacity=".38">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <ellipse key={i} cx={x} cy={y + i * 4} rx={i * 30} ry={i * 17} transform={`rotate(${(seed % 40) - 20} ${x} ${y})`} />
        ))}
      </g>
    </svg>
  );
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
      <span className={`anh anh--thay anh--${variant}`} data-loai={place.category}>
        <Contours place={place} />
        <Icon name={place.category} size={40} />
        {hero && <span className="anh__chu">Chưa có ảnh</span>}
      </span>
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
