import { useMemo } from 'react';
import type { Place } from '../../data/types';
import {
  countIf, NEED_LABEL, NO_FILTERS, relax, searchHints, SORT_LABEL, toggleNeed, type Ctx, type Filters, type SortKey,
} from '../../lib/filters';
import { focusSoon } from '../../lib/focusSoon';
import { placeAt, type Plan } from '../../lib/itinerary';
import { useLikes } from '../../lib/useLikes';
import Icon from '../Icon';
import FilterBar from './FilterBar';
import LikesActions from './LikesActions';
import PlaceList, { type PlaceListProps } from './PlaceList';
import { SearchBox } from './SearchFilter';
import './filters.css';

export interface ExploreViewProps extends Omit<PlaceListProps, 'resetOn'> {
  /** Mọi điểm hiện được, chưa lọc. */
  pool: Place[];
  query: string;
  onQuery: (q: string) => void;
  filters: Filters;
  onFilters: (v: Filters) => void;
  sort: SortKey;
  onSort: (v: SortKey) => void;
  floating: boolean;
  /** Máy tính: bộ lọc bày sẵn. */
  wide?: boolean;
  onCompact?: (v: boolean) => void;
  /** Có danh sách người khác gửi thì có lối mở lại Hợp ý. */
  onOpenMatch?: () => void;
  onBuildFrom?: (ids: string[]) => void;
  /** Chữ trên chip cụm, null là không lọc theo cụm. */
  cluster?: string | null;
  onClearCluster?: () => void;
  /** Lần đầu mở: một câu nói site này làm gì; có hàm này là còn hiện. */
  onDismissIntro?: () => void;
}

export default function ExploreView(props: ExploreViewProps) {
  const { places, plan, pool, query, filters, sort, strip, wide, cluster } = props;
  const { likes } = useLikes();
  const planned = useMemo(
    () => new Set(props.trial ? [] : pool.filter((p) => placeAt(plan, p.id) !== null).map((p) => p.id)),
    [pool, plan, props.trial],
  );
  const ctx: Ctx = { liked: new Set(likes.ids), planned, drive: props.drive };
  const filtered = !!query.trim() || filters.categories.length + filters.needs.length > 0 || !!cluster;
  const hearted = filters.needs.includes('tim') && likes.ids.length > 0;
  const hints = searchHints(query)
    .filter((n) => !filters.needs.includes(n))
    .map((need) => ({ need, count: countIf(pool, '', filters, ctx, { need }) }))
    .filter((h) => h.count > 0);
  const quiet = strip && !filtered && !props.onOpenMatch;

  const clear = () => {
    props.onQuery('');
    props.onFilters(NO_FILTERS);
    focusSoon('input[type="search"][aria-label="Tìm điểm"]');
  };

  const empty = () => {
    if (filters.needs.includes('tim') && !likes.ids.length) {
      return { text: 'Chưa thả tim điểm nào. Bấm hình tim trên ảnh để giữ lại điểm muốn đi.', button: 'Xem mọi điểm', act: clear };
    }
    if (query.trim() && hints.length) return { text: 'Bấm gợi ý ở trên để lọc.', button: 'Xoá tìm kiếm', act: clear };
    if (query.trim()) {
      return { text: `Không có điểm nào tên "${query.trim()}". Thử tên ngắn hơn hoặc bỏ bộ lọc.`, button: 'Xoá tìm kiếm', act: clear };
    }
    if (!filters.needs.length) return { text: 'Không có điểm nào thuộc loại đã chọn.', button: 'Bỏ lọc', act: clear };
    const labels = filters.needs.map((n) => NEED_LABEL[n]);
    const text = labels.length > 1 ? `Không có điểm nào vừa ${labels.join(' vừa ')}.` : `Không có điểm nào hợp bộ lọc ${labels[0]}.`;
    const less = relax(pool, query, filters, ctx);
    if (!less) return { text, button: 'Bỏ lọc', act: clear };
    return {
      text,
      button: `Bỏ ${less.label}, còn ${less.count} điểm`,
      act: () => {
        props.onFilters(less.next);
        focusSoon('.kp__dau');
      },
    };
  };
  const none = places.length === 0 ? empty() : null;

  return (
    <div className={`kp${strip ? ' kp--dai' : ''}`}>
      <SearchBox query={query} onQuery={props.onQuery} floating={props.floating} />
      {hints.length > 0 && (
        <div className="kp__goi" role="group" aria-label="Gợi ý bộ lọc">
          {hints.map((h) => (
            <button
              key={h.need}
              type="button"
              className="chip"
              onClick={() => {
                props.onQuery('');
                props.onFilters(toggleNeed(filters, h.need));
                focusSoon('.kp__dau');
              }}
            >
              <Icon name="loc" size={20} />
              Lọc: {NEED_LABEL[h.need]} ({h.count})
            </button>
          ))}
        </div>
      )}
      {props.onDismissIntro && !wide && <Intro onDismiss={props.onDismissIntro} />}
      <FilterBar
        value={filters}
        onChange={props.onFilters}
        sort={sort}
        onSort={props.onSort}
        pool={pool}
        query={query}
        ctx={ctx}
        total={places.length}
        wide={wide}
        cluster={cluster}
        onClearCluster={props.onClearCluster}
      />
      {/* Chỗ đứng của focus khi điểm vừa xem không còn trong danh sách; chỉ hiện khi đang được focus. */}
      <h2 className="kp__dau" tabIndex={-1}>
        Danh sách điểm
      </h2>
      <div className={`kp__dem${quiet && !wide ? ' kp__dem--an' : ''}`}>
        <p className="kp__so" role="status">
          {places.length > 0 ? `${places.length} điểm` : ''}
        </p>
        {strip && hearted && <LikesActions />}
        {props.onOpenMatch && (
          <button type="button" className="kp__nut kp__hop-y" onClick={props.onOpenMatch}>
            Hợp ý
          </button>
        )}
        {!strip && !wide && !!places.length && props.onCompact && (
          <button type="button" className="kp__nut" aria-pressed={!!props.compact} onClick={() => props.onCompact!(!props.compact)}>
            {props.compact ? 'Ảnh lớn' : 'Xem gọn'}
          </button>
        )}
        {filtered && !quiet && (
          <button
            type="button"
            className="kp__nut"
            onClick={() => {
              props.onClearCluster?.();
              clear();
            }}
          >
            Bỏ lọc
          </button>
        )}
        {wide && (
          <select className="kp__xep" aria-label="Xếp theo" value={sort} onChange={(e) => props.onSort(e.target.value as SortKey)}>
            {(Object.keys(SORT_LABEL) as SortKey[])
              .filter((k) => k !== 'lich' || planned.size > 0)
              .map((k) => (
                <option key={k} value={k}>
                  {SORT_LABEL[k]}
                </option>
              ))}
          </select>
        )}
      </div>
      {props.onDismissIntro && wide && <Intro onDismiss={props.onDismissIntro} />}
      <div className="kp__cuon khu__cuon">
        {hearted && !strip && (
          <LikesActions onBuildFrom={props.onBuildFrom} buildIds={likes.ids} buildLabel={`Xếp lịch từ ${likes.ids.length} điểm`} />
        )}
        {none ? (
          <div className="kp__trong">
            <p role="status">{none.text}</p>
            <button type="button" className="btn btn--phu" onClick={none.act}>
              {none.button}
            </button>
          </div>
        ) : (
          <PlaceList {...props} resetOn={[query, filters, sort, cluster]} />
        )}
      </div>
    </div>
  );
}

function Intro({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div className="kp__gioi">
      <p>Chọn chỗ đi, xếp lịch 2–3 ngày quanh Buôn Ma Thuột, xem cẩm nang và chuẩn bị đồ.</p>
      <button
        type="button"
        aria-label="Đóng lời giới thiệu"
        onClick={() => {
          onDismiss();
          focusSoon('.loc .chip, .loc-pc button', { preventScroll: true });
        }}
      >
        <Icon name="dong" size={20} />
      </button>
    </div>
  );
}
