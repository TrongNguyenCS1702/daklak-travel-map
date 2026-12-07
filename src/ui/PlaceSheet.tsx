import { useRef, useState, type PointerEvent } from 'react';
import { BMT_ORIGIN, type CultureSectionId, type Place } from '../data/types';
import { driveMinutes } from '../lib/driveTime';
import { estimateMinutes } from '../lib/driveTime';
import { durationLabel } from '../lib/format';
import { placeUrl } from '../lib/mapsLink';

export const CULTURE_LABEL: Record<CultureSectionId, string> = {
  'nha-dai': 'Nhà dài Ê Đê và chế độ mẫu hệ',
  'nguoi-mnong-ho-lak': "Người M'Nông và hồ Lắk",
  'cong-chieng': 'Không gian văn hóa cồng chiêng',
  voi: 'Voi ở Đắk Lắk',
  'ca-phe': 'Cà phê Buôn Ma Thuột',
  'nen-va-khong-nen': 'Nên và không nên khi vào buôn',
};

export interface PlaceSheetProps {
  place: Place;
  onClose: () => void;
  onAdd: (place: Place) => void;
  inPlan: boolean;
  onOpenCulture?: (id: CultureSectionId) => void;
  drive?: (a: string, b: string) => number;
}

function Placeholder({ name }: { name: string }) {
  return (
    <div className="photo-empty" role="img" aria-label={`Chưa có ảnh cho ${name}`}>
      <svg viewBox="0 0 320 160" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
        <rect width="320" height="160" fill="#ead8b4" />
        <circle cx="244" cy="46" r="20" fill="#d9a23e" />
        <path d="M0 120 L70 62 L120 100 L190 40 L260 104 L320 74 V160 H0Z" fill="#8c3b21" opacity=".85" />
        <path d="M0 138 L80 96 L150 128 L230 88 L320 130 V160 H0Z" fill="#2f4538" />
      </svg>
      <span>Chưa có ảnh</span>
    </div>
  );
}

export default function PlaceSheet({ place, onClose, onAdd, inPlan, onOpenCulture, drive = driveMinutes }: PlaceSheetProps) {
  const [dragY, setDragY] = useState(0);
  const startY = useRef<number | null>(null);
  const [photoIdx, setPhotoIdx] = useState(0);
  const fromBmt = drive(BMT_ORIGIN.id, place.id) || estimateMinutes(BMT_ORIGIN.lngLat, place.lngLat);

  const onDown = (e: PointerEvent) => {
    startY.current = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (startY.current === null) return;
    setDragY(Math.max(0, e.clientY - startY.current));
  };
  const onUp = () => {
    if (dragY > 90) onClose();
    setDragY(0);
    startY.current = null;
  };

  return (
    <aside
      className="sheet"
      role="dialog"
      aria-label={place.name}
      style={dragY ? { transform: `translateY(${dragY}px)`, transition: 'none' } : undefined}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div
        className="sheet__grab"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <span className="sheet__handle" aria-hidden="true" />
      </div>
      <button type="button" className="sheet__close" onClick={onClose} aria-label="Đóng thẻ địa điểm">
        ✕
      </button>

      <div className="sheet__scroll">
        {place.photos.length === 0 ? (
          <Placeholder name={place.name} />
        ) : (
          <div className="photos">
            <div
              className="photos__strip"
              tabIndex={0}
              aria-label="Ảnh, vuốt ngang để xem thêm"
              onScroll={(e) => {
                const el = e.currentTarget;
                setPhotoIdx(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
              }}
            >
              {place.photos.map((ph, i) => (
                <figure key={ph.src} className="photos__item">
                  <img src={ph.src} alt={`${place.name}, ảnh ${i + 1}`} loading="lazy" decoding="async" />
                  <figcaption>
                    Ảnh: {ph.credit} ·{' '}
                    <a href={ph.sourceUrl} target="_blank" rel="noreferrer noopener">
                      {ph.license}
                    </a>
                  </figcaption>
                </figure>
              ))}
            </div>
            {place.photos.length > 1 && (
              <div className="photos__dots" aria-hidden="true">
                {place.photos.map((ph, i) => (
                  <i key={ph.src} className={i === photoIdx ? 'on' : ''} />
                ))}
              </div>
            )}
          </div>
        )}

        <div className="sheet__body">
          <h2 className="sheet__title">{place.name}</h2>
          {place.tier === 'lan-sau' && <p className="sheet__later">Để dành lần sau</p>}
          <ul className="facts">
            <li>
              <span aria-hidden="true">🚗</span> ~{fromBmt}' từ BMT
            </li>
            <li>
              <span aria-hidden="true">⏱</span> {durationLabel(place.durationMin)}
            </li>
            {place.ticket && (
              <li>
                <span aria-hidden="true">🎟</span> {place.ticket}
              </li>
            )}
            {place.hours && (
              <li>
                <span aria-hidden="true">🕗</span> {place.hours}
              </li>
            )}
          </ul>
          {place.januaryNote && (
            <p className="note">
              <strong>Tháng 1:</strong> {place.januaryNote}
            </p>
          )}
          <p className="why">
            <strong>Vì sao nên đi:</strong> {place.why}
          </p>
          {place.tips.length > 0 && (
            <div className="tips">
              <h3>Mẹo</h3>
              <ul>
                {place.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}
          {place.address && <p className="address">{place.address}</p>}
          {place.cultureSection && (
            <button
              type="button"
              className="culture-link"
              onClick={() => onOpenCulture?.(place.cultureSection!)}
            >
              📖 Đọc về {CULTURE_LABEL[place.cultureSection]}
            </button>
          )}
        </div>
      </div>

      <div className="sheet__actions">
        <button
          type="button"
          className={`btn btn--primary${inPlan ? ' btn--done' : ''}`}
          disabled={inPlan}
          onClick={() => onAdd(place)}
        >
          {inPlan ? 'Đã có trong lịch' : '+ Thêm vào lịch'}
        </button>
        <a className="btn btn--ghost" href={placeUrl(place)} target="_blank" rel="noreferrer noopener">
          Mở Google Maps
        </a>
      </div>
    </aside>
  );
}
