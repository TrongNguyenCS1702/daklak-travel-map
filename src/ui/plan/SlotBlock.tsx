import { useEffect, useRef, useState } from 'react';
import type { Slot } from '../../data/types';
import type { DayView } from '../../lib/dayView';
import { fmtMinutes } from '../../lib/format';
import { addCustom, MAX_CUSTOM, slotLoad, type DayNumber, type SlotKey } from '../../lib/itinerary';
import { fmtClock, slotStart, slotTimeline } from '../../lib/timeline';
import { slotText, SLOT_NAME } from '../explore/planText';
import { byBoat, travelText } from '../../lib/travelText';
import Icon from '../Icon';
import { useBoard } from './board';
import CustomItemForm from './CustomItemForm';
import GapBlock from './GapBlock';
import ItemWarnings from './ItemWarnings';
import LunchLink from './LunchLink';
import PlanItem from './PlanItem';
import { OverWarning } from './Warning';

const TITLE: Record<Slot, string> = { sang: 'Sáng', trua: 'Trưa', chieu: 'Chiều', toi: 'Tối' };

export interface SlotBlockProps {
  slotKey: SlotKey;
  orders: Map<string, number>;
  view: DayView;
  /** Khối gợi ý của buổi này đang mở; `near` là đang bày quán gần. */
  open: boolean;
  near: boolean;
  onOpen: (open: boolean, near?: boolean) => void;
}

export default function SlotBlock({ slotKey, orders, view, open, near, onOpen }: SlotBlockProps) {
  const { plan, places, byId, drive, edit, drag, readOnly } = useBoard();
  const [adding, setAdding] = useState(false);
  const [full, setFull] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const wasAdding = useRef(false);
  // Đóng ô thêm việc thì focus về nút đã mở nó.
  useEffect(() => {
    if (!adding && wasAdding.current) addButton.current?.focus();
    wasAdding.current = adding;
  }, [adding]);
  const day = Number(slotKey[0]) as DayNumber;
  const slot = slotKey.slice(2) as Slot;
  const times = slotTimeline(plan, slotKey, places, drive);
  const load = slotLoad(plan, slotKey, places, drive);
  const over = load.usedMin - load.capacityMin;
  // Điểm đầu tới muộn hơn mốc của buổi thì ghi giờ tới thật.
  const from = slot !== 'sang' && times.length ? times[0].arriveMin : slotStart(plan, slotKey, places, drive);
  const home = load.legs.find((l) => l.to === 'bmt');
  const legText = (l: { from: string; to: string; minutes: number }) =>
    travelText(fmtMinutes(l.minutes), byId.get(l.from), byId.get(l.to));
  const target = drag?.target?.slot === slotKey ? drag.target.index : null;
  const others = times.filter((t) => t.id !== drag?.id);
  const before = target === null ? undefined : others[target]?.id;
  const nameOf = (id: string) => (id === 'bmt' ? 'Buôn Ma Thuột' : (byId.get(id)?.name ?? id));
  const tooLong = view.warnings.find((w) => w.kind === 'qua-gio' && w.slot === slotKey);
  const minor = tooLong?.kind === 'qua-gio' && tooLong.minor;
  const hungry = view.hungry === slotKey;
  const gap = readOnly ? undefined : view.gaps.get(slotKey);
  const nearList = near && !readOnly && view.near.length ? view.near : undefined;
  const shown = open && !!(gap || nearList);

  // Nút thêm việc riêng đổi dáng theo chỗ nó đứng.
  const ownLabel = shown
    ? slot === 'trua'
      ? `Thêm quán ${gap?.ideas.length || nearList ? 'khác ' : ''}hoặc việc riêng`
      : 'Thêm việc riêng'
    : gap?.ideas.length
      ? 'Việc riêng'
      : times.length
        ? 'Thêm việc riêng'
        : 'Thêm quán ăn hoặc việc riêng';
  const quiet = shown || times.length > 0 || !!gap?.ideas.length;

  const addOwn = adding ? (
    <CustomItemForm
      submitLabel="Thêm"
      error={full && Object.keys(plan.custom).length >= MAX_CUSTOM ? `Đã đủ ${MAX_CUSTOM} việc riêng. Bỏ bớt một việc rồi thêm.` : undefined}
      onCancel={() => {
        setAdding(false);
        setFull(false);
      }}
      onSubmit={(item) => {
        const next = addCustom(plan, slotKey, item);
        // Không thêm được (đầy, hoặc đang chỉ xem) thì giữ nguyên chữ đã gõ.
        if (next === plan) return setFull(true);
        if (edit(next, `Đã thêm ${item.title.trim()} vào ${slotText(slotKey)}.`)) setAdding(false);
      }}
    />
  ) : (
    <button
      type="button"
      ref={addButton}
      className={quiet ? 'nut-chu buoi__them' : 'buoi__trong buoi__them'}
      aria-label={ownLabel === 'Việc riêng' ? 'Thêm việc riêng' : undefined}
      onClick={() => setAdding(true)}
    >
      {ownLabel !== 'Việc riêng' && <Icon name="cong" size={20} />}
      {ownLabel}
    </button>
  );

  return (
    // Cả khối buổi là chỗ thả, để thả lên tên buổi hay nút bên dưới vẫn vào buổi đó.
    <div className="buoi" data-drop={slotKey}>
      <div className="buoi__dau">
        <h4>{TITLE[slot]}</h4>
        <span>từ {fmtClock(from)}</span>
        <span className="buoi__con">
          {times.length === 0 ? 'trống' : minor ? 'sát giờ' : over > 0 ? '' : over === 0 ? 'vừa đủ giờ' : `còn ${fmtMinutes(-over)}`}
        </span>
        {hungry &&
          (view.near.length && !readOnly ? (
            <button type="button" className="nut-chu buoi__an" aria-expanded={open && near} onClick={() => onOpen(!(open && near), true)}>
              Ăn gì gần đây
            </button>
          ) : (
            <LunchLink />
          ))}
      </div>
      {tooLong?.kind === 'qua-gio' && !tooLong.minor && (
        <OverWarning warning={tooLong} day={day} swappable={!!(tooLong.dropId && view.swaps.get(tooLong.dropId)?.length)} detail={`Các điểm và đường lái hết ${fmtMinutes(load.usedMin)}, buổi ${SLOT_NAME[slot]} chỉ có ${fmtMinutes(load.capacityMin)}.`} />
      )}
      <ul
        className={`buoi__ds buoi__ds--${day}${target !== null ? ' buoi__ds--tha' : ''}${target !== null && !before ? ' buoi__ds--cuoi' : ''}`}
        aria-label={slotText(slotKey)}
      >
        {times.map((t) => {
          const leg = load.legs.find((l) => l.to === t.id);
          return (
            <PlanItem
              key={t.id}
              id={t.id}
              time={t}
              day={day}
              order={orders.get(t.id)}
              drive={leg && leg.minutes > 0 ? `${legText(leg)}${byBoat(byId.get(leg.from), byId.get(leg.to)) ? ',' : ''} từ ${nameOf(leg.from)}` : undefined}
              dropBefore={before === t.id}
              warnings={<ItemWarnings id={t.id} day={day} view={view} />}
            />
          );
        })}
      </ul>
      <GapBlock day={day} gap={gap} near={nearList} open={shown} onOpen={(next) => onOpen(next)} addOwn={addOwn} />
      {home && home.minutes > 0 && <p className="buoi__ve">{legText(home)}{byBoat(byId.get(home.from), undefined) ? ',' : ''} về Buôn Ma Thuột</p>}
    </div>
  );
}
