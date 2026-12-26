/** Hàng lọc: điện thoại một hàng cuộn ngang và nút "Lọc"; máy tính bày sẵn các loại, còn lại nằm sau nút "Lọc". */
import { useState } from 'react';
import { CATEGORIES, type Place } from '../../data/types';
import {
  countIf, NEED_LABEL, NEEDS, NO_FILTERS, toggleCategory, toggleNeed, type Ctx, type Filters, type Need, type SortKey,
} from '../../lib/filters';
import { focusSoon } from '../../lib/focusSoon';
import Icon from '../Icon';
import FilterSheet from './FilterSheet';
import { CATEGORY_LABEL } from './SearchFilter';

export interface FilterBarProps {
  value: Filters;
  onChange: (v: Filters) => void;
  sort: SortKey;
  onSort: (v: SortKey) => void;
  /** Mọi điểm đang hiện được, để đếm mỗi chip còn lại bao nhiêu. */
  pool: Place[];
  query: string;
  ctx: Ctx;
  /** Số điểm đang hiện. */
  total: number;
  wide?: boolean;
  /** Đang chỉ xem các điểm của một cụm vừa bấm trên bản đồ. */
  cluster?: string | null;
  onClearCluster?: () => void;
}

export interface ChipInfo {
  key: string;
  label: string;
  on: boolean;
  /** Đang tắt mà bật lên thì không ra điểm nào. */
  dead: boolean;
  category?: Place['category'];
  toggle: () => void;
}

export function chipsOf({ value, onChange, pool, query, ctx }: FilterBarProps) {
  const categories: ChipInfo[] = CATEGORIES.map((c) => {
    const on = value.categories.includes(c);
    return {
      key: c,
      label: CATEGORY_LABEL[c],
      category: c,
      on,
      dead: !on && countIf(pool, query, value, ctx, { category: c }) === 0,
      toggle: () => onChange(toggleCategory(value, c)),
    };
  });
  // Chưa điểm nào đánh dấu check-in thì không bày nút.
  const offered = NEEDS.filter((n) => n !== 'checkin' || value.needs.includes(n) || pool.some((p) => p.checkin));
  const needs = offered.map((n: Need): ChipInfo => {
    const on = value.needs.includes(n);
    return {
      key: n,
      label: NEED_LABEL[n],
      on,
      // "Đã thả tim" lúc chưa có tim vẫn bấm được: danh sách trống chỉ cách thả tim.
      dead: !on && n !== 'tim' && countIf(pool, query, value, ctx, { need: n }) === 0,
      toggle: () => onChange(toggleNeed(value, n)),
    };
  });
  return { categories, needs };
}

export function Chip({ chip, count }: { chip: ChipInfo; count?: boolean }) {
  return (
    <button
      type="button"
      className="chip"
      data-loai={chip.category}
      data-loc={chip.key}
      aria-pressed={chip.on}
      disabled={chip.dead}
      onClick={chip.toggle}
    >
      {chip.category && <Icon name={chip.category} size={20} />}
      {chip.key === 'checkin' && <Icon name="may-anh" size={20} />}
      {chip.label}
      {count && chip.dead && <span className="chip__so">0</span>}
    </button>
  );
}

export default function FilterBar(props: FilterBarProps) {
  const { value, cluster } = props;
  const [open, setOpen] = useState(false);
  const { categories, needs } = chipsOf(props);
  const count = value.categories.length + value.needs.length;

  const clusterChip = cluster && (
    <button
      type="button"
      className="chip chip--cum"
      aria-label={`Bỏ lọc: ${cluster}`}
      onClick={() => {
        props.onClearCluster?.();
        focusSoon('.loc .chip:not(.chip--cum), .loc-pc .chip', { preventScroll: true });
      }}
    >
      {cluster}
      <Icon name="dong" size={18} />
    </button>
  );

  const openButton = (
    <button type="button" className={`chip chip--loc${count ? ' chip--co' : ''}`} aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Icon name="loc" size={20} />
      {count ? `Lọc (${count})` : 'Lọc'}
    </button>
  );
  const sheet = open && (
    <FilterSheet
      categories={categories}
      needs={needs}
      sort={props.sort}
      onSort={props.onSort}
      planned={props.ctx.planned.size > 0}
      total={props.total}
      onClear={() => props.onChange(NO_FILTERS)}
      onClose={() => setOpen(false)}
    />
  );

  const checkin = needs.find((n) => n.key === 'checkin');
  const others = needs.filter((n) => n !== checkin);

  if (props.wide) {
    return (
      <div className="loc-pc">
        {clusterChip}
        <div className="loc-pc__loai" role="group" aria-label="Lọc địa điểm theo loại">
          {categories.map((c) => (
            <button
              key={c.key}
              type="button"
              className="o-loai"
              data-loai={c.category}
              aria-pressed={c.on}
              disabled={c.dead}
              onClick={c.toggle}
            >
              <Icon name={c.category!} size={22} />
              {c.label}
            </button>
          ))}
          {checkin && (
            <button type="button" className="o-loai" aria-pressed={checkin.on} disabled={checkin.dead} onClick={checkin.toggle}>
              <Icon name="may-anh" size={22} />
              {checkin.label}
            </button>
          )}
        </div>
        <div className="loc-pc__can" role="group" aria-label="Đang cần">
          {openButton}
          {others
            .filter((c) => c.on)
            .map((c) => (
              <Chip
                key={c.key}
                chip={{
                  ...c,
                  toggle: () => {
                    c.toggle();
                    // Chip tắt là biến mất: focus về nút "Lọc".
                    focusSoon('.loc-pc .chip--loc', { preventScroll: true });
                  },
                }}
              />
            ))}
        </div>
        {sheet}
      </div>
    );
  }

  const heart = others.find((n) => n.key === 'tim')!;
  const rest = others.filter((n) => n !== heart);
  const all = [...(props.ctx.liked.size ? [heart] : []), ...categories, ...rest];
  // Đang bật đứng trước; chip không ra điểm nào thì không bày ra cho chật.
  // "Check-in" luôn đứng ngay sau "Lọc".
  const row = [
    ...(checkin && !checkin.dead ? [checkin] : []),
    ...[heart, ...categories, ...rest].filter((c) => c.on),
    ...all.filter((c) => !c.on && !c.dead),
  ];
  return (
    <>
      <div className="loc" role="group" aria-label="Lọc địa điểm">
        {clusterChip}
        {openButton}
        {row.map((c) => (
          <Chip
            key={c.key}
            chip={{
              ...c,
              toggle: () => {
                c.toggle();
                // Chip đổi chỗ trong hàng: giữ focus ở đúng nó.
                focusSoon(`.loc [data-loc="${c.key}"]`);
              },
            }}
          />
        ))}
      </div>
      {sheet}
    </>
  );
}
