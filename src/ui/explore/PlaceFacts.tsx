import type { CultureSectionId, Place } from '../../data/types';

export const CULTURE_LABEL: Record<CultureSectionId, string> = {
  'nha-dai': 'Nhà dài Ê Đê và chế độ mẫu hệ',
  'nguoi-mnong-ho-lak': "Người M'Nông và hồ Lắk",
  'cong-chieng': 'Không gian văn hóa cồng chiêng',
  voi: 'Voi ở Đắk Lắk',
  'ca-phe': 'Cà phê Buôn Ma Thuột',
  'nen-va-khong-nen': 'Nên và không nên khi vào buôn',
};

const ASK = 'Hỏi lại trước khi đi.';
const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};
const viDate = (iso: string) => iso.split('-').reverse().join('/');

/** Phần chữ của trang chi tiết, theo đúng thứ tự trong bản thiết kế. */
export default function PlaceFacts({ place, onOpenCulture }: { place: Place; onOpenCulture: (id: CultureSectionId) => void }) {
  return (
    <>
      {(place.unverified || place.coordPrecision) && (
        <p className="ct__nhan">
          {place.unverified && <span className="nhan nhan--luu-y">Chưa xác minh còn mở</span>}
          {place.coordPrecision && <span className="nhan nhan--luu-y">Vị trí gần đúng</span>}
        </p>
      )}
      {place.tier === 'lan-sau' && <p className="ct__phu">Để dành lần sau</p>}
      <p>{place.why}</p>
      {place.januaryNote && (
        <>
          <h3>Tháng 1</h3>
          <p>{place.januaryNote}</p>
        </>
      )}
      {place.ticket || place.hours ? (
        <>
          <h3>Vé và giờ mở cửa</h3>
          <p>Vé: {place.ticket ?? ASK}</p>
          <p>Giờ mở cửa: {place.hours ?? ASK}</p>
        </>
      ) : (
        // Mẹo đã nói giá tham khảo và dặn hỏi tại chỗ thì không dặn lần nữa.
        !place.tips.some((t) => t.includes('hỏi tại chỗ')) && (
          <>
            <h3>Vé và giờ mở cửa</h3>
            <p>{ASK}</p>
          </>
        )
      )}
      {place.tips.length > 0 && (
        <>
          <h3>Mẹo</h3>
          <ul className="ct__meo">
            {place.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </>
      )}
      {(place.address || place.phone) && (
        <>
          <h3>Địa chỉ và liên hệ</h3>
          {place.address && <p>{place.address}</p>}
          {place.phone && (
            <a className="ct__lien" href={`tel:${place.phone.replace(/[^\d+]/g, '')}`}>
              {place.phone}
            </a>
          )}
        </>
      )}
      {place.cultureSection && (
        <button type="button" className="ct__vanhoa" onClick={() => onOpenCulture(place.cultureSection!)}>
          Đọc về {CULTURE_LABEL[place.cultureSection]}
        </button>
      )}
      <h3>Nguồn</h3>
      <p className="ct__phu">Kiểm tra ngày {viDate(place.verifiedAt)}</p>
      <ul className="ct__nguon">
        {place.sources.map((s) => (
          <li key={s}>
            <a className="ct__lien" href={s} target="_blank" rel="noreferrer noopener">
              {host(s)}
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
