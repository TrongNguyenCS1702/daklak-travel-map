import { useEffect, useMemo, useRef, useState } from 'react';
import type { CultureSectionId, Place } from '../../data/types';
import { driveMinutes } from '../../lib/driveTime';
import { focusSoon } from '../../lib/focusSoon';
import type { Filters, SortKey } from '../../lib/filters';
import type { Likes } from '../../lib/likes';
import { placeAt, removeFromPlan, type Plan, type SlotKey } from '../../lib/itinerary';
import { addBeforeSunset } from '../../lib/sunset';
import ExploreView from '../explore/ExploreView';
import { NoticeContext } from '../explore/HeartButton';
import MatchView from '../explore/MatchView';
import PlaceDetail from '../explore/PlaceDetail';
import { slotText } from '../explore/planText';
import SlotPicker from '../explore/SlotPicker';
import { cardSelector, useReturnFocus } from '../explore/useReturnFocus';
import type { Level } from '../shell/sheetLevels';
import '../explore/explore.css';

export interface ExploreAreaProps {
  /** Đã lọc theo ô tìm và loại; bản đồ nhận đúng danh sách này. */
  places: Place[];
  /** Mọi điểm, kể cả điểm ẩn, để tính giờ cho lịch cũ. */
  allPlaces: Place[];
  plan: Plan;
  query: string;
  onQuery: (q: string) => void;
  filters: Filters;
  onFilters: (v: Filters) => void;
  sort: SortKey;
  onSort: (v: SortKey) => void;
  /** Máy tính: bộ lọc bày sẵn thay cho nút "Lọc". */
  wide?: boolean;
  /** Danh sách kiểu gọn (điện thoại). */
  compact?: boolean;
  onCompact?: (v: boolean) => void;
  /** Đang ở màn Hợp ý (`#/hop-y`). */
  match?: boolean;
  /** Tim người khác gửi trong lần mở này. */
  friend?: Likes | null;
  brokenLink?: boolean;
  onOpenMatch?: () => void;
  onCloseMatch?: () => void;
  /** Mở "Xếp lịch giúp mình" từ các điểm này; chưa có thì không hiện nút. */
  onBuildFrom?: (ids: string[]) => void;
  onNotice?: (text: string) => void;
  /** Điểm đang mở trang chi tiết (theo `#/kham-pha/<id>`), null là đang ở danh sách. */
  selected: Place | null;
  level: Level;
  /** Điện thoại: khu nằm trong tấm kéo, ô tìm nổi trên bản đồ. */
  floating: boolean;
  hoveredId: string | null;
  onHoverPlace: (id: string | null) => void;
  onFocusPlace: (id: string) => void;
  onOpenPlace: (id: string) => void;
  /** Mở một điểm từ trong trang điểm khác (quán gần đây). */
  onOpenNearby?: (id: string, scrolled: number) => void;
  /** Chỗ cuộn cần trả lại cho trang điểm đang mở. */
  detailScroll?: number;
  onClosePlace: () => void;
  /** Thêm, đổi buổi, bỏ: `message` là câu báo. */
  onChangePlan: (plan: Plan, message: string) => void;
  onOpenCulture: (id: CultureSectionId) => void;
  onShowOnMap: () => void;
  /** Chip "N điểm quanh …" khi vừa bấm một cụm trên bản đồ; `places` đã được lọc theo cụm. */
  cluster?: string | null;
  onClearCluster?: () => void;
  drive?: (a: string, b: string) => number;
  /** Chữ của nút quay lại, khi điểm được mở từ khu khác. */
  backLabel?: string;
  trial?: boolean;
  onDismissIntro?: () => void;
}

/** Khu Khám phá: danh sách thẻ, trang chi tiết nằm đè lên để giữ vị trí cuộn, lớp chọn buổi. */
export default function ExploreArea(props: ExploreAreaProps) {
  const { plan, selected, floating, drive = driveMinutes } = props;
  const [picking, setPicking] = useState<Place | null>(null);
  const list = useRef<HTMLDivElement>(null);
  useReturnFocus(selected?.id ?? null, list, props.cluster, props.match);
  // Đóng Hợp ý: focus về nút đã mở nó, không rơi về body.
  const wasMatch = useRef(false);
  useEffect(() => {
    if (props.match) wasMatch.current = true;
    else if (wasMatch.current && !selected) {
      wasMatch.current = false;
      focusSoon(['.kp__hop-y', '.kp__dau'], { preventScroll: true });
    }
  }, [props.match, selected]);
  const pool = useMemo(() => props.allPlaces.filter((p) => !p.hidden), [props.allPlaces]);
  /** Dòng ở Hợp ý đã mở trang chi tiết. */
  const fromMatch = useRef<string | null>(null);
  if (!props.match && !selected) fromMatch.current = null;
  // Trang chi tiết đứng ở mức tấm riêng: danh sách bên dưới giữ nguyên kiểu đang bày, kẻo mất chỗ cuộn.
  const strip = useRef(false);
  if (!props.match && !selected) strip.current = floating && props.level !== 'cao';

  const pick = (place: Place, slot: SlotKey) => {
    const verb = placeAt(plan, place.id) === null ? 'thêm vào' : 'chuyển sang';
    props.onChangePlan(addBeforeSunset(plan, place.id, slot, props.allPlaces), `Đã ${verb} ${slotText(slot)}.`);
  };
  const remove = (place: Place) => {
    const at = placeAt(plan, place.id);
    if (!at) return;
    const from = at === 'unscheduled' ? 'mục Chưa xếp' : `Ngày ${at[0]}`;
    props.onChangePlan(removeFromPlan(plan, place.id), `Đã bỏ ${place.name} khỏi ${from}.`);
  };

  return (
    <NoticeContext.Provider value={props.onNotice ?? (() => {})}>
    <div className="khu">
      <div className={`khu khu--ds${selected || props.match ? ' khu--an' : ''}`} ref={list}>
        <ExploreView
          places={props.places}
          plan={plan}
          query={props.query}
          onQuery={props.onQuery}
          pool={pool}
          filters={props.filters}
          onFilters={props.onFilters}
          sort={props.sort}
          onSort={props.onSort}
          wide={props.wide}
          compact={props.compact}
          onCompact={props.onCompact}
          onOpenMatch={props.friend ? props.onOpenMatch : undefined}
          onBuildFrom={props.onBuildFrom}
          hoveredId={props.hoveredId}
          // Đang xem chi tiết thì ô tìm nổi cũng cất đi.
          floating={floating && !selected}
          strip={strip.current}
          drive={drive}
          onOpen={props.onOpenPlace}
          onAdd={setPicking}
          onHover={props.onHoverPlace}
          onFocusPlace={props.onFocusPlace}
          cluster={props.cluster}
          onClearCluster={props.onClearCluster}
          trial={props.trial}
          onDismissIntro={props.onDismissIntro}
        />
      </div>
      {props.match && !selected && (
        <div className="khu khu--chitiet">
          <MatchView
            friend={props.friend ?? null}
            broken={props.brokenLink}
            places={pool}
            drive={drive}
            focusId={fromMatch.current}
            onOpen={(id) => {
              fromMatch.current = id;
              props.onOpenPlace(id);
            }}
            onClose={() => props.onCloseMatch?.()}
            onBuildFrom={props.onBuildFrom}
          />
        </div>
      )}
      {selected && (
        <div className="khu khu--chitiet">
          <PlaceDetail
            key={selected.id}
            place={selected}
            plan={plan}
            known={props.allPlaces}
            drive={drive}
            compact={floating && props.level === 'thap'}
            onShowOnMap={floating ? props.onShowOnMap : undefined}
            backLabel={props.backLabel}
            trial={props.trial}
            onClose={props.onClosePlace}
            onPickSlot={() => setPicking(selected)}
            onRemove={() => remove(selected)}
            onOpenCulture={props.onOpenCulture}
            onOpenPlace={props.onOpenNearby ?? props.onOpenPlace}
            scrollTo={props.detailScroll}
          />
        </div>
      )}
      {picking && (
        <SlotPicker
          place={picking}
          plan={plan}
          known={props.allPlaces}
          drive={drive}
          onPick={(slot) => pick(picking, slot)}
          onClose={() => setPicking(null)}
          // Nút + trên thẻ biến mất sau khi thêm: focus về chính thẻ đó.
          trial={props.trial}
          fallbackFocus={() => list.current?.querySelector<HTMLElement>(cardSelector(picking.id))}
        />
      )}
    </div>
    </NoticeContext.Provider>
  );
}
