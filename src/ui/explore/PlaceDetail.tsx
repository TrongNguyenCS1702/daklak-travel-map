import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BMT_ORIGIN, type CultureSectionId, type Place } from '../../data/types';
import { fmtMinutes } from '../../lib/format';
import { stayText } from '../../lib/placeText';
import { placeAt, type Plan } from '../../lib/itinerary';
import { photosUrl, placeUrl } from '../../lib/mapsLink';
import Icon from '../Icon';
import HeartButton from './HeartButton';
import PlaceFacts, { PhotoSpots } from './PlaceFacts';
import { usePlaceDetails } from './placeDetails';
import PlacePhoto from './PlacePhoto';
import PlaceSummary from './PlaceSummary';
import PlanStatus from './PlanStatus';
import VideoBox, { useVideos, videoInsteadOfPhoto, VideoList } from './VideoBox';
import './detail.css';

export interface PlaceDetailProps {
  place: Place;
  plan: Plan;
  known: Place[];
  drive: (a: string, b: string) => number;
  /** Điện thoại: có nút "Xem trên bản đồ". */
  onShowOnMap?: () => void;
  /** Tấm ở mức thấp: chỉ còn tên và giờ lái. */
  compact?: boolean;
  onClose: () => void;
  backLabel?: string;
  trial?: boolean;
  onPickSlot: () => void;
  onRemove: () => void;
  onOpenCulture: (id: CultureSectionId) => void;
  /** `scrolled`: chỗ đang cuộn của trang này, để Back về đúng đó. */
  onOpenPlace?: (id: string, scrolled: number) => void;
  /** Quay lại trang này thì cuộn về đây. */
  scrollTo?: number;
}

/** Ảnh vuốt ngang, mỗi ảnh một dòng ghi công. */
function Gallery({ place }: { place: Place }) {
  const [index, setIndex] = useState(0);
  const [broken, setBroken] = useState<string[]>([]);
  // Ảnh từ thứ hai nằm trong dữ liệu chi tiết (PlaceSources tải); tới nơi thì nối vào sau ảnh đầu.
  const later = usePlaceDetails()?.[place.id]?.photos ?? [];
  const photos = [...place.photos, ...later];
  if (photos.length === 0) return <PlacePhoto place={place} variant="hero" />;
  const many = photos.length > 1;
  return (
    <div className="ct__anh">
      <div
        className="ct__dai"
        tabIndex={many ? 0 : undefined}
        role={many ? 'group' : undefined}
        aria-label={many ? 'Ảnh, vuốt ngang để xem thêm' : undefined}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
      >
        {photos.map((ph) => (
          <figure key={ph.src}>
            <PlacePhoto place={place} photo={ph} variant="hero" onBroken={() => setBroken((b) => [...b, ph.src])} />
            <figcaption hidden={broken.includes(ph.src)}>
              {ph.illustrative && <b>Ảnh món, không phải ảnh quán. </b>}
              Ảnh: {ph.credit},{' '}
              <a href={ph.sourceUrl} target="_blank" rel="noreferrer noopener">
                {ph.license}
              </a>
            </figcaption>
          </figure>
        ))}
      </div>
      {many && (
        <span className="ct__dem" aria-hidden="true">
          {index + 1}/{photos.length}
        </span>
      )}
    </div>
  );
}

export default function PlaceDetail(props: PlaceDetailProps) {
  const { place, plan, drive } = props;
  const back = useRef<HTMLButtonElement>(null);
  const planned = placeAt(plan, place.id) !== null;
  useEffect(() => back.current?.focus({ preventScroll: true }), []);
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (props.scrollTo) scroller.current!.scrollTop = props.scrollTo;
  }, []);
  // "Bỏ khỏi lịch", "Xem trên bản đồ" và ảnh tự biến mất khi dùng: kéo focus về để Escape vẫn đóng được.
  const showsMap = !!props.onShowOnMap;
  useEffect(() => {
    const active = document.activeElement;
    const lost = !active || active === document.body || (props.compact && !!active.closest('.ct__nut'));
    if (lost) back.current?.focus({ preventScroll: true });
  }, [planned, showsMap, props.compact]);

  const stay = stayText(place);
  const videos = useVideos(place.id);
  const [playing, setPlaying] = useState<string | null>(null);
  // Tấm hạ xuống mức thấp thì khung video đầu trang mất: kéo lên lại không tự phát tiếp.
  useEffect(() => {
    if (props.compact) setPlaying(null);
  }, [props.compact]);
  // Không có ảnh mà có video: video đầu đứng ở chỗ của ảnh. Không tải được danh sách thì vẫn là hình vẽ.
  const videoFirst = videoInsteadOfPhoto(place.id) && videos?.length !== 0;
  // Ảnh đã cuộn qua hàng nút thì hàng nút cần nền riêng.
  const [past, setPast] = useState(false);
  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const photo = e.currentTarget.querySelector<HTMLElement>('.anh--hero, .ct__dau-video');
    setPast(!!photo && e.currentTarget.scrollTop > photo.offsetHeight - 56);
  };
  const solid = past && !props.compact;
  return (
    <article
      className={`ct${props.compact ? ' ct--gon' : ''}`}
      aria-label={place.name}
      onKeyDown={(e) => e.key === 'Escape' && props.onClose()}
    >
      <div className={`ct__tren${solid ? ' ct__tren--dac' : ''}`}>
        <button type="button" className="ct__noi ct__lui" aria-label={props.backLabel ?? 'Quay lại danh sách'} ref={back} onClick={props.onClose}>
          <Icon name="quay-lai" size={22} />
        </button>
        {/* Tên đã có ở tiêu đề bên dưới: đây chỉ để nhìn. */}
        {solid && (
          <span className="ct__tren-ten" aria-hidden="true">
            {place.name}
          </span>
        )}
        <span className="ct__phai">
          {props.onShowOnMap && !props.compact && (
            <button type="button" className="ct__noi" aria-label="Xem trên bản đồ" onClick={props.onShowOnMap}>
              <Icon name="kham-pha" size={20} />
              {/* Hàng nút đã đặc thì chỗ đó dành cho tên điểm. */}
              {solid ? 'Bản đồ' : 'Xem trên bản đồ'}
            </button>
          )}
          <HeartButton id={place.id} name={place.name} className="ct__noi" />
        </span>
      </div>
      <div className="ct__cuon khu__cuon" ref={scroller} onScroll={onScroll}>
        {!props.compact &&
          (videoFirst ? (
            <div className="ct__dau-video">{videos && <VideoList hero videos={videos.slice(0, 1)} playing={playing} onPlay={setPlaying} />}</div>
          ) : (
            <Gallery place={place} />
          ))}
        <div className="ct__than">
          <h2 className="ct__ten">{place.name}</h2>
          <PlaceSummary place={place} />
          <ul className="ct__gio">
            <li>
              <Icon name="o-to" size={18} />
              <span>
                {fmtMinutes(drive(BMT_ORIGIN.id, place.id))} từ Buôn Ma Thuột{place.board && ', gồm thuyền'}
              </span>
            </li>
            {stay && (
              <li>
                <Icon name="dong-ho" size={18} />
                <span>{stay[0].toUpperCase() + stay.slice(1)}</span>
              </li>
            )}
          </ul>
          {!videoFirst && <VideoBox videos={(videos ?? []).slice(0, 1)} playing={playing} onPlay={setPlaying} />}
          <PhotoSpots id={place.id} />
          <a className="ct__gmaps" href={photosUrl(place)} target="_blank" rel="noreferrer noopener">
            <Icon name="kham-pha" size={20} />
            Xem ảnh trên Google Maps
          </a>
          <PlanStatus trial={props.trial} place={place} plan={plan} known={props.known} drive={drive} onRemove={props.onRemove} />
          <PlaceFacts
            place={place}
            plan={plan}
            known={props.known}
            drive={drive}
            onOpenCulture={props.onOpenCulture}
            onOpenPlace={(id) => props.onOpenPlace?.(id, scroller.current!.scrollTop)}
          />
          {place.board && <p>Nút Chỉ đường dẫn đến {place.board.label} (vị trí ước chừng), không tới ghim bên kia hồ.</p>}
          {/* Video còn lại xuống dưới phần thông tin; video đầu đã ở trên (hay ở chỗ của ảnh). */}
          <VideoBox title="Video khác" videos={(videos ?? []).slice(1)} playing={playing} onPlay={setPlaying} />
        </div>
      </div>
      <div className="ct__nut">
        <button type="button" className="btn btn--primary" onClick={props.onPickSlot}>
          {planned ? 'Đổi buổi' : 'Thêm vào lịch'}
        </button>
        <a className="btn btn--phu" href={placeUrl(place)} target="_blank" rel="noreferrer noopener">
          <Icon name="chi-duong" size={20} />
          Chỉ đường
        </a>
      </div>
    </article>
  );
}
