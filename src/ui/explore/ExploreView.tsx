import { useEffect, useRef } from 'react';
import type { Category, Place } from '../../data/types';
import { focusSoon } from '../../lib/focusSoon';
import { placeAt, type Plan } from '../../lib/itinerary';
import Icon from '../Icon';
import PlaceCard from './PlaceCard';
import { FilterChips, SearchBox } from './SearchFilter';

/** Thẻ đứng yên chừng này thì bản đồ mới dời tới. */
const REST_MS = 150;

export interface ExploreViewProps {
  places: Place[];
  plan: Plan;
  query: string;
  onQuery: (q: string) => void;
  categories: Category[];
  onCategories: (v: Category[]) => void;
  /** Điểm đang được pin hoặc thẻ rê vào. */
  hoveredId: string | null;
  floating: boolean;
  /** Dải thẻ vuốt ngang (điện thoại, tấm chưa kéo hết). */
  strip: boolean;
  drive: (a: string, b: string) => number;
  onOpen: (id: string) => void;
  onAdd: (place: Place) => void;
  onHover: (id: string | null) => void;
  onFocusPlace: (id: string) => void;
  /** Chữ trên chip cụm, null là không lọc theo cụm. */
  cluster?: string | null;
  onClearCluster?: () => void;
  /** Lịch đang xem mới là gợi ý: thẻ không gắn nhãn ngày. */
  trial?: boolean;
  /** Lần đầu mở: một câu nói site này làm gì; có hàm này là còn hiện. */
  onDismissIntro?: () => void;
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

export default function ExploreView(props: ExploreViewProps) {
  const { places, query, categories, strip, cluster } = props;
  const list = useRef<HTMLUListElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Chỉ vuốt thật mới dời bản đồ, không tính cuộn do đổi bộ lọc hay đưa focus. */
  const swiped = useRef(false);
  const filtered = !!query.trim() || categories.length > 0 || !!cluster;
  const swipe = () => {
    swiped.current = true;
  };

  useEffect(() => () => clearTimeout(timer.current), []);
  // Đổi điều kiện lọc thì xem lại từ thẻ đầu.
  useEffect(() => {
    swiped.current = false;
    clearTimeout(timer.current);
    list.current?.scrollTo?.({ left: 0 });
    list.current?.parentElement?.scrollTo?.({ top: 0 });
  }, [query, categories, cluster]);

  return (
    <div className={`kp${strip ? ' kp--dai' : ''}`}>
      <SearchBox query={query} onQuery={props.onQuery} floating={props.floating} />
      {props.onDismissIntro && (
        <div className="kp__gioi">
          <p>Chọn chỗ đi, xếp lịch 2–3 ngày quanh Buôn Ma Thuột, xem cẩm nang và chuẩn bị đồ.</p>
          <button
            type="button"
            aria-label="Đóng lời giới thiệu"
            onClick={() => {
              props.onDismissIntro?.();
              focusSoon('.loc .chip', { preventScroll: true });
            }}
          >
            <Icon name="dong" size={20} />
          </button>
        </div>
      )}
      <FilterChips value={categories} onChange={props.onCategories} cluster={cluster} onClearCluster={props.onClearCluster} />
      {/* Chỗ đứng của focus khi điểm vừa xem không còn trong danh sách; chỉ hiện khi đang được focus. */}
      <h2 className="kp__dau" tabIndex={-1}>
        Danh sách điểm
      </h2>
      <p className={`kp__so${strip && !filtered ? ' sr-only' : ''}`} role="status">
        {places.length > 0 ? `${places.length} điểm` : ''}
      </p>
      <div className="kp__cuon khu__cuon">
        {places.length === 0 ? (
          <div className="kp__trong">
            <p role="status">
              {query.trim()
                ? `Không có điểm nào tên "${query.trim()}". Thử tên ngắn hơn hoặc bỏ bộ lọc.`
                : 'Không có điểm nào thuộc loại đã chọn.'}
            </p>
            <button
              type="button"
              className="btn btn--phu"
              onClick={() => {
                props.onQuery('');
                props.onCategories([]);
                focusSoon('input[type="search"][aria-label="Tìm điểm"]');
              }}
            >
              Xoá tìm kiếm
            </button>
          </div>
        ) : (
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
                at={props.trial ? null : placeAt(props.plan, p.id)}
                suggested={props.trial && placeAt(props.plan, p.id) !== null}
                marked={props.hoveredId === p.id}
                drive={props.drive}
                onOpen={props.onOpen}
                onAdd={props.onAdd}
                onHover={props.onHover}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
