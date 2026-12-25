import { useEffect, useRef } from 'react';
import type { Place } from '../../data/types';
import { groupByArea } from '../../lib/filters';
import { placeAt, type Plan } from '../../lib/itinerary';
import Icon from '../Icon';
import PlaceCard from './PlaceCard';
import PlaceRow, { PhotoCredits } from './PlaceRow';

/** Thẻ đứng yên chừng này thì bản đồ mới dời tới. */
const REST_MS = 150;

export interface PlaceListProps {
  places: Place[];
  plan: Plan;
  /** Đổi một trong các giá trị này thì xem lại từ thẻ đầu. */
  resetOn: unknown[];
  /** Dải thẻ vuốt ngang (điện thoại, tấm chưa kéo hết). */
  strip: boolean;
  /** Kiểu gọn, nhóm theo khu. */
  compact?: boolean;
  /** Điểm đang được pin hoặc thẻ rê vào. */
  hoveredId: string | null;
  drive: (a: string, b: string) => number;
  onOpen: (id: string) => void;
  onAdd: (place: Place) => void;
  onHover: (id: string | null) => void;
  onFocusPlace: (id: string) => void;
  /** Lịch đang xem mới là gợi ý: thẻ không gắn nhãn ngày. */
  trial?: boolean;
}

/** Thẻ sát mép trái dải nhất. */
function restingCard(strip: HTMLElement): string | undefined {
  const left = strip.getBoundingClientRect().left;
  const cards = [...strip.children] as HTMLElement[];
  const end = strip.scrollLeft > 0 && strip.scrollLeft >= strip.scrollWidth - strip.clientWidth - 2;
  const distance = (el: HTMLElement) => Math.abs(el.getBoundingClientRect().left - left - 16);
  const best = end ? cards.at(-1) : cards.sort((a, b) => distance(a) - distance(b))[0];
  return best?.dataset.id;
}

export default function PlaceList(props: PlaceListProps) {
  const { places, strip } = props;
  const list = useRef<HTMLUListElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Chỉ vuốt thật mới dời bản đồ, không tính cuộn do đổi bộ lọc hay đưa focus. */
  const swiped = useRef(false);
  const swipe = () => {
    swiped.current = true;
  };

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    swiped.current = false;
    clearTimeout(timer.current);
    list.current?.scrollTo?.({ left: 0 });
    list.current?.closest('.kp__cuon')?.scrollTo?.({ top: 0 });
  }, props.resetOn);

  const at = (p: Place) => (props.trial ? null : placeAt(props.plan, p.id));
  const suggested = (p: Place) => props.trial && placeAt(props.plan, p.id) !== null;
  const addLabel = (p: Place) =>
    suggested(p) ? `Đổi buổi cho ${p.name}, đã có trong lịch gợi ý` : `Thêm ${p.name} vào lịch`;

  if (props.compact && !strip) {
    return (
      <div className="kp__gon">
        {groupByArea(places).map((g) => (
          <section key={g.name}>
            <h3 className="kp__khu">
              {g.name}
              <span>{g.places.length} điểm</span>
            </h3>
            <ul className="dd__ds">
              {g.places.map((p) => (
                <PlaceRow
                  key={p.id}
                  place={p}
                  at={at(p)}
                  marked={props.hoveredId === p.id}
                  drive={props.drive}
                  onOpen={props.onOpen}
                  onHover={props.onHover}
                >
                  {!at(p) && (
                    <button type="button" className="the__them" aria-label={addLabel(p)} onClick={() => props.onAdd(p)}>
                      <Icon name="cong" size={22} />
                    </button>
                  )}
                </PlaceRow>
              ))}
            </ul>
          </section>
        ))}
        <PhotoCredits places={places} />
      </div>
    );
  }

  return (
    <ul
      ref={list}
      className={strip ? 'kp__dai' : 'kp__luoi'}
      onTouchMove={swipe}
      onWheel={swipe}
      onScroll={(e) => {
        const el = e.currentTarget;
        clearTimeout(timer.current);
        if (!strip || !swiped.current) return;
        timer.current = setTimeout(() => {
          // Đã đứng yên: cuộn do chương trình sau đó không dời bản đồ nữa.
          swiped.current = false;
          const id = restingCard(el);
          if (id) props.onFocusPlace(id);
        }, REST_MS);
      }}
    >
      {places.map((p, i) => (
        <PlaceCard
          key={p.id}
          // Dải ngang thấy được hai thẻ, lưới thấy được bốn.
          eager={i < (strip ? 2 : 4)}
          place={p}
          at={at(p)}
          suggested={suggested(p)}
          marked={props.hoveredId === p.id}
          drive={props.drive}
          onOpen={props.onOpen}
          onAdd={props.onAdd}
          onHover={props.onHover}
        />
      ))}
    </ul>
  );
}
