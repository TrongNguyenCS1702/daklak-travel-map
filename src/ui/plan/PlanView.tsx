/** Bảng lịch trình: dải ngày để chọn, một ngày (hoặc các ngày cạnh nhau) và mục chưa xếp. */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Place } from '../../data/types';
import { applySuggested } from '../../lib/applySuggested';
import { DEFAULT_PLANS } from '../../lib/defaultPlans';
import { driveMinutes } from '../../lib/driveTime';
import { focusSoon } from '../../lib/focusSoon';
import {
  activeSlotKeys,
  movePlace,
  placeAt,
  removeFromPlan,
  setDays,
  type DayLength,
  type DayNumber,
  type Plan,
  type SlotKey,
} from '../../lib/itinerary';
import { addBeforeSunset } from '../../lib/sunset';
import { slotText } from '../explore/planText';
import BuildButton from '../build/BuildButton';
import SlotPicker from '../explore/SlotPicker';
import IcsButton from '../prep/IcsButton';
import AskDate from './AskDate';
import { BoardContext, dayCount, daysText, itemName, movedText, planSize, removedText, type Board } from './board';
import DayColumn from './DayColumn';
import DayTabs from './DayTabs';
import PlanHeader from './PlanHeader';
import SuggestButton from './SuggestButton';
import TrialBanner from './TrialBanner';
import { useDragItem, type DropTarget } from './useDragItem';
import WarmDays from './WarmDays';
import Unscheduled from './Unscheduled';
import { useWarningNews } from './useWarningNews';
import './plan.css';

/** Màn từ cỡ này thì mở sẵn các ngày cạnh nhau. */
const WIDE_FROM = 1360;

export interface PlanViewProps {
  plan: Plan;
  places: Place[];
  drive?: (a: string, b: string) => number;
  suggested?: Record<DayLength, Plan>;
  /** Đang xem thử lịch gợi ý, chưa lưu. */
  trial: boolean;
  desktop: boolean;
  day: DayNumber;
  onDay: (day: DayNumber) => void;
  /** Trả về false nếu lịch không được đổi (đang xem lịch được gửi tới). */
  onChange: (plan: Plan, label: string, key?: string) => boolean | void;
  onAccept: () => void;
  onStartEmpty: () => void;
  /** Vừa nhận một lịch chưa có ngày đi: hỏi một dòng đầu trang, tới khi chọn hay để sau. */
  askDate?: boolean;
  onAskedDate?: () => void;
  /** Mở "Xếp lịch giúp mình". */
  onBuild?: () => void;
  onPreviewDays: (days: DayLength) => void;
  onOpenPlace: (id: string) => void;
  /** Tên thay đổi sẽ được hoàn tác; không có là chưa có gì. */
  undoLabel?: string | null;
  onUndo?: () => void;
  /** Đang bày các ngày cạnh nhau hay một ngày. */
  onWide?: (wide: boolean) => void;
  /** Lịch được gửi tới, chưa nhận: chỉ xem, không gợi ý, không nút sửa. */
  readOnly?: boolean;
  /** Điểm đã thả tim. */
  liked?: ReadonlySet<string>;
  /** Mở một mục Cẩm nang. */
  onOpenGuide?: (id: 'an-gi') => void;
  /** Câu báo cho việc không đổi gì. */
  onNotice?: (text: string) => void;
  /** Dòng lịch vừa được chạm hay focus. */
  onFocusPlace?: (id: string) => void;
  shareBase?: () => string;
  /** Buổi mở sẵn khối gợi ý và cuộn tới (đến từ màn Hôm nay). */
  openGap?: SlotKey;
  /** Đã mở xong: lần sau đừng tự mở, cuộn hay lấy tiêu điểm nữa. */
  onGapOpened?: () => void;
  /** Nằm cuối bảng lịch. */
  footer?: React.ReactNode;
}

const NONE: ReadonlySet<string> = new Set();

const here = () => `${window.location.origin}${window.location.pathname}`;

export default function PlanView(props: PlanViewProps) {
  const { plan, places, drive = driveMinutes, suggested = DEFAULT_PLANS, trial, desktop, onDay, readOnly = false, liked = NONE } = props;
  const byId = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [datePanel, setDatePanel] = useState(false);
  const [swap, setSwap] = useState<{ id: string; at: string | null } | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const [picking, setPicking] = useState<Place | null>(null);
  const [gapToOpen, setGapToOpen] = useState(props.openGap);
  const [expanded, setExpanded] = useState(() => window.innerWidth >= WIDE_FROM);
  const root = useRef<HTMLDivElement>(null);
  const latest = useRef(plan);
  latest.current = plan;
  const setSwapId = (id: string | null) => setSwap(id === null ? null : { id, at: placeAt(latest.current, id) });
  // Mục chuyển buổi hay bị bỏ thì danh sách thay của nó đóng lại.
  useEffect(() => setSwap((s) => (s && placeAt(plan, s.id) !== s.at ? null : s)), [plan]);
  const swapId = swap && placeAt(plan, swap.id) === swap.at ? swap.id : null;
  const news = useWarningNews(plan, places, drive, liked);
  /** Chỗ cần nhận focus sau khi lịch vẽ lại. */
  const focusNext = useRef<string | null>(null);
  /** Buổi vừa chọn trong lớp chọn buổi, chờ lớp đóng xong mới chuyển. */
  const picked = useRef<SlotKey | null>(null);

  const count = dayCount(plan);
  const days = Array.from({ length: count }, (_, i) => (i + 1) as DayNumber);
  const day = Math.min(props.day, count) as DayNumber;
  const wide = desktop && expanded;
  const total = planSize(plan);
  const { onWide } = props;
  useEffect(() => onWide?.(wide), [wide, onWide]);

  const edit = (next: Plan, label: string, key?: string) => props.onChange(next, label, key) !== false;

  const follow = (id: string, next: Plan) => {
    const at = placeAt(next, id);
    if (at && at !== 'unscheduled' && Number(at[0]) !== day) onDay(Number(at[0]) as DayNumber);
  };
  const move = (id: string, next: Plan, label: string) => {
    if (!edit(next, label)) return;
    if (placeAt(plan, id) !== placeAt(next, id)) setOpenId(null);
    follow(id, next);
    focusNext.current = `[data-handle="${id}"]`;
  };
  const remove = (id: string) => {
    const from = placeAt(plan, id);
    if (!from || !edit(removeFromPlan(plan, id), removedText(itemName(plan, byId, id), from))) return;
    setOpenId(null);
    focusNext.current = `[data-drop="${from}"] :is(.lap__dong, [data-handle]), .ngay--${from[0]} .ngay__them`;
  };
  const add = (id: string, next: Plan, label: string) => {
    if (!edit(next, label)) return;
    setOpenId(null);
    setSwapId(null);
    setAdded(id);
    follow(id, next);
    focusNext.current = `[data-item="${id}"] button.dong__ten`;
  };
  const drop = (id: string, to: DropTarget) => {
    const now = latest.current;
    // Vừa bị gỡ (Ctrl+Z giữa lúc kéo) thì thôi.
    if (placeAt(now, id) === null) return;
    const next = movePlace(now, id, to.slot, to.index);
    const name = itemName(now, byId, id);
    const same = placeAt(now, id) === to.slot;
    edit(next, same ? `Đã đổi thứ tự ${name}.` : movedText(name, to.slot));
  };
  const { drag, startDrag, wasDragged } = useDragItem(latest, root, drop, () => props.onNotice?.('Chưa đổi gì. Thả vào một buổi.'));

  useEffect(() => {
    if (!focusNext.current) return;
    (root.current?.querySelector<HTMLElement>(focusNext.current) ?? root.current?.querySelector<HTMLElement>('.plan__dau h2'))?.focus();
    focusNext.current = null;
  });

  const changeDays = (next: DayLength) => {
    if (trial) return props.onPreviewDays(next);
    const changed = setDays(plan, next);
    const pushed = changed.unscheduled.length - plan.unscheduled.length;
    edit(changed, `Đã đổi sang ${daysText(next)}.${pushed > 0 ? ` ${pushed} mục chuyển vào Chưa xếp.` : ''}`);
  };
  const useSuggestion = () => edit(applySuggested(plan, suggested[plan.days], places, drive), 'Đã thay bằng lịch gợi ý.');
  /** Dải xem thử và nút gợi ý của lịch trống biến mất khi bấm. */
  const leaveTo = (act: () => void) => () => {
    act();
    focusSoon('.plan__dau h2', { preventScroll: true });
  };
  const pickDay = (d: DayNumber) => {
    onDay(d);
    if (wide) root.current?.querySelector(`.ngay--${d}`)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  };

  const board: Board = {
    plan,
    places,
    byId,
    drive,
    edit,
    move,
    remove,
    openPlace: props.onOpenPlace,
    openGuide: props.onOpenGuide,
    focusPlace: (id) => {
      const place = byId.get(id);
      if (place && !place.hidden) props.onFocusPlace?.(id);
    },
    add,
    added,
    swapId,
    setSwapId,
    focusAfter: (selector) => (focusNext.current = selector),
    liked,
    readOnly,
    canFix: !readOnly && !trial,
    pickSlot: setPicking,
    openId,
    setOpenId,
    drag,
    startDrag,
    wasDragged,
  };

  const dragText = !drag
    ? ''
    : `Đang kéo ${itemName(plan, byId, drag.id)}.${
        drag.target ? ` Thả vào ${slotText(drag.target.slot)}, vị trí ${drag.target.index + 1}.` : ''
      }`;

  return (
    <BoardContext.Provider value={board}>
      <div className={`plan khu__cuon${wide ? ' plan--rong' : ''}${drag ? ' plan--keo' : ''}`} ref={root}>
        <PlanHeader
          plan={plan}
          desktop={desktop}
          expanded={expanded}
          onExpand={() => setExpanded((v) => !v)}
          onDays={changeDays}
          onBuild={readOnly ? undefined : props.onBuild && (() => props.onBuild!())}
          undoLabel={props.undoLabel ?? null}
          onUndo={() => props.onUndo?.()}
          onDate={(next, label) => edit(next, label)}
          shareBase={props.shareBase ?? here}
          onDatePanel={setDatePanel}
        />
        {props.askDate && !datePanel && !trial && !readOnly && !plan.startDate && total > 0 && (
          <AskDate
            plan={plan}
            onDate={(next, label) => {
              const taken = edit(next, label);
              if (taken) leaveTo(() => props.onAskedDate?.())();
              return taken;
            }}
            onLater={leaveTo(() => props.onAskedDate?.())}
          />
        )}
        {trial && <TrialBanner onAccept={leaveTo(props.onAccept)} onStartEmpty={desktop ? leaveTo(props.onStartEmpty) : undefined} />}
        {/* Điện thoại: lối vào "Xếp lịch giúp mình" thấy được ngay đầu trang. Lịch trống đã có nút lớn bên dưới. */}
        {!desktop && (trial || (total > 0 && !readOnly && props.onBuild)) && (
          <div className="plan__loi">
            {total > 0 && !readOnly && props.onBuild && <BuildButton className="nut-nho" onClick={() => props.onBuild!()} />}
            {trial && (
              <button type="button" className="nut-chu" onClick={leaveTo(props.onStartEmpty)}>
                Tự xếp từ đầu
              </button>
            )}
          </div>
        )}
        {total === 0 && (
          <p className="plan__trong">
            <b>Lịch trống. Bạn muốn bắt đầu từ đâu?</b> Dùng lịch gợi ý rồi sửa tiếp, hoặc chọn một điểm ở Khám phá rồi
            bấm “Thêm vào lịch”.
          </p>
        )}
        {total === 0 && !readOnly && props.onBuild && <BuildButton className="btn btn--primary xl-vao--trong" onClick={() => props.onBuild!()} />}
        {total === 0 && !trial && <SuggestButton days={plan.days} empty onUse={leaveTo(useSuggestion)} />}
        <DayTabs days={days} active={wide ? 0 : day} onPick={pickDay} cards={!desktop} />
        {!wide && !drag && <WarmDays days={days} />}
        <div className="plan__cot" data-so={wide ? count : 1}>
          {(wide ? days : [day]).map((d) => (
            <DayColumn
              key={d}
              day={d}
              openGap={gapToOpen}
              onGapOpened={() => {
                setGapToOpen(undefined);
                props.onGapOpened?.();
              }}
            />
          ))}
        </div>
        <Unscheduled />
        {total > 0 && !trial && <SuggestButton days={plan.days} empty={false} onUse={useSuggestion} />}
        <IcsButton plan={plan} places={places} drive={drive} />
        {props.footer}
        <p className="sr-only" role="status" data-testid="keo-bao">
          {dragText}
        </p>
        <p className="sr-only" role="status" data-testid="canh-moi">
          {news}
        </p>
      </div>
      {drag && (
        <div className="bong" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          {itemName(plan, byId, drag.id)}
        </div>
      )}
      {picking && (
        <SlotPicker
          place={picking}
          plan={plan}
          known={places}
          drive={drive}
          onPick={(slot) => (picked.current = slot)}
          // Đổi ngày trong địa chỉ khi lớp còn mở sẽ làm hỏng mục lịch sử của lớp.
          onClose={() => {
            setPicking(null);
            const slot = picked.current;
            picked.current = null;
            if (slot) move(picking.id, addBeforeSunset(plan, picking.id, slot, places), movedText(picking.name, slot));
          }}
          fallbackFocus={() => root.current?.querySelector<HTMLElement>(`[data-handle="${picking.id}"]`)}
        />
      )}
    </BoardContext.Provider>
  );
}
