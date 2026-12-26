import type { CultureSectionId, Place } from '../../data/types';
import { dayWarnings, walkDay } from '../../lib/daySummary';
import { placeAt, type DayNumber, type Plan } from '../../lib/itinerary';
import { openDuring } from '../../lib/openHours';
import { priceText } from '../../lib/placeText';
import { startNote } from '../../lib/timeline';
import { dayDate, dayLabel } from '../../lib/tripDate';
import { linkPhones } from '../guide/phones';
import { warningText } from '../plan/dayText';
import NearbyFood from './NearbyFood';
import { usePlaceDetails } from './placeDetails';
import PlaceSources from './PlaceSources';
import { lightShort } from './PlaceSummary';

export const CULTURE_LABEL: Record<CultureSectionId, string> = {
  'nha-dai': 'Nhà dài Ê Đê và chế độ mẫu hệ',
  'nguoi-mnong-ho-lak': "Người M'Nông và hồ Lắk",
  'cong-chieng': 'Không gian văn hóa cồng chiêng',
  voi: 'Voi ở Đắk Lắk',
  'ca-phe': 'Cà phê Buôn Ma Thuột',
  'nen-va-khong-nen': 'Nên và không nên khi vào buôn',
};

const ASK = 'Hỏi lại trước khi đi.';

export interface PlaceFactsProps {
  place: Place;
  plan: Plan;
  known: Place[];
  drive: (a: string, b: string) => number;
  onOpenCulture: (id: CultureSectionId) => void;
  onOpenPlace: (id: string) => void;
}

/** Mở hay đóng đúng vào ngày và giờ điểm nằm trong lịch; chưa chọn ngày thì chỉ có giờ thường. */
function plannedOpening(place: Place, plan: Plan, known: Place[], drive: (a: string, b: string) => number) {
  const at = placeAt(plan, place.id);
  if (!place.open || !at || at === 'unscheduled') return null;
  const day = Number(at[0]) as DayNumber;
  const date = dayDate(plan, day);
  if (!date) return null;
  const ctx = { places: known, drive };
  const time = walkDay(plan, day, ctx).flatMap((w) => w.line).find((t) => t.id === place.id);
  if (!time) return null;
  const label = dayLabel(plan, day);
  const warning = dayWarnings(plan, day, ctx).find((w) => w.kind === 'dong-cua' && w.placeId === place.id);
  if (warning) {
    const { title, detail } = warningText(warning, plan, day, time);
    return { closed: true, text: [`${label}:`, title, detail].filter(Boolean).join(' ') };
  }
  // Lịch đã nói phải chờ tour (hay trễ tour) thì không nói thêm câu thứ hai.
  if (startNote(place, at, time)) return null;
  return openDuring(place, date.getDay(), time.startMin, time.leaveMin) ? { closed: false, text: `${label}: Mở cửa vào giờ bạn tới.` } : null;
}

/** Mục "Góc chụp", đứng ngay sau video đầu trang. Giờ nắng đã nói trọn ở hàng tóm tắt thì không nhắc lại. */
export function PhotoSpots({ id }: { id: string }) {
  const checkin = usePlaceDetails()?.[id]?.checkin;
  if (!checkin) return null;
  return (
    <>
      <h3>Góc chụp</h3>
      <ul className="ct__meo">
        {checkin.spots.map((spot) => (
          <li key={spot}>{spot}</li>
        ))}
      </ul>
      {checkin.light && lightShort(checkin.light) !== checkin.light && <p>Giờ nắng đẹp: {checkin.light}</p>}
      {checkin.fee && <p>Phí: {linkPhones(checkin.fee)}</p>}
    </>
  );
}

/** Phần chữ của trang chi tiết, theo đúng thứ tự trong bản thiết kế. */
export default function PlaceFacts({ place, plan, known, drive, onOpenCulture, onOpenPlace }: PlaceFactsProps) {
  const opening = plannedOpening(place, plan, known, drive);
  const price = priceText(place);
  const doing = place.category === 'an-uong' || place.category === 'luu-tru' ? 'Đáng chú ý' : 'Nên làm';
  return (
    <>
      {(place.unverified || place.coordPrecision) && (
        <p className="ct__nhan">
          {place.unverified && <span className="nhan nhan--luu-y">Chưa xác minh còn mở</span>}
          {place.coordPrecision && <span className="nhan nhan--luu-y">Vị trí gần đúng</span>}
        </p>
      )}
      {place.tier === 'lan-sau' && <p className="ct__phu">Để dành lần sau</p>}
      <p>{linkPhones(place.why)}</p>
      {place.singleSource && <p className="ct__phu">Mới có một nguồn: nên hỏi lại trước khi đi.</p>}
      {place.highlights && (
        <>
          <h3>{doing}</h3>
          <ul className="ct__meo">
            {place.highlights.map((h) => (
              <li key={h}>{linkPhones(h)}</li>
            ))}
          </ul>
        </>
      )}
      {place.dishes && (
        <>
          <h3>Món nên gọi</h3>
          <ul className="ct__mon">
            {place.dishes.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </>
      )}
      {place.januaryNote && (
        <>
          <h3>Tháng 1</h3>
          <p>{linkPhones(place.januaryNote)}</p>
        </>
      )}
      {(price || place.priceNote) && (
        <>
          <h3>Giá tham khảo</h3>
          {price && (
            <p>
              <b>{price}</b>
            </p>
          )}
          {place.priceNote && <p className="ct__phu">{linkPhones(place.priceNote)}</p>}
        </>
      )}
      {place.ticket || place.hours ? (
        <>
          <h3>Vé và giờ mở cửa</h3>
          {opening && <p className={opening.closed ? 'ct__dong' : 'ct__mo'}>{opening.text}</p>}
          <p>Vé: {place.ticket ? linkPhones(place.ticket) : ASK}</p>
          <p>Giờ mở cửa: {place.hours ? linkPhones(place.hours) : ASK}</p>
        </>
      ) : (
        // Mẹo đã nói giá tham khảo và dặn hỏi tại chỗ thì không dặn lần nữa; chỗ ngủ đã có khối giá.
        !(place.category === 'luu-tru' && (price || place.priceNote)) &&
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
              <li key={t}>{linkPhones(t)}</li>
            ))}
          </ul>
        </>
      )}
      {(place.address || place.phone) && (
        <>
          <h3>Địa chỉ và liên hệ</h3>
          {place.address && <p>{place.address}</p>}
          {place.phone && (
            <a className="ct__goi" href={`tel:${place.phone.replace(/[^\d+]/g, '')}`}>
              Gọi {place.phone}
            </a>
          )}
        </>
      )}
      <NearbyFood place={place} plan={plan} known={known} drive={drive} onOpenPlace={onOpenPlace} />
      {place.cultureSection && (
        <button type="button" className="ct__vanhoa" onClick={() => onOpenCulture(place.cultureSection!)}>
          Đọc về {CULTURE_LABEL[place.cultureSection]}
        </button>
      )}
      <PlaceSources place={place} />
    </>
  );
}
