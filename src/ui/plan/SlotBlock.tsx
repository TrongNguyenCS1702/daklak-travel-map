import type { Slot } from '../../data/types';
import type { DayView } from '../../lib/dayView';
import { fmtMinutes } from '../../lib/format';
import type { DayNumber, SlotKey } from '../../lib/itinerary';
import { fmtClock, SLOT_END, slotLoad, slotStart, slotTimeline } from '../../lib/timeline';
import { slotText, SLOT_NAME } from '../explore/planText';
import { byBoat, travelText } from '../../lib/travelText';
import { useBoard } from './board';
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
  const { plan, places, byId, drive, drag, readOnly } = useBoard();
  const day = Number(slotKey[0]) as DayNumber;
  const slot = slotKey.slice(2) as Slot;
  const times = slotTimeline(plan, slotKey, places, drive);
  const load = slotLoad(plan, slotKey, places, drive);
  const over = load.usedMin - load.capacityMin;
  // Điểm đầu tới muộn hơn mốc của buổi thì ghi giờ tới thật.
  const from = slot !== 'sang' && times.length ? times[0].arriveMin : slotStart(plan, slotKey, places, drive);
  const home = load.home;
  const until = fmtClock(SLOT_END[slot]);
  const overText = load.capacityMin
    ? `${home ? `Về tới ${byId.get(home.to)?.name ?? 'Buôn Ma Thuột'}` : 'Rời điểm cuối'} lúc ${fmtClock(load.startMin + load.usedMin)}, buổi ${SLOT_NAME[slot]} chỉ tới ${until}.`
    : `Buổi trước kéo tới ${fmtClock(load.startMin)}, buổi ${SLOT_NAME[slot]} hết từ ${until}.`;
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
        <OverWarning warning={tooLong} day={day} swappable={!!(tooLong.dropId && view.swaps.get(tooLong.dropId)?.length)} detail={overText} />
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
      <GapBlock day={day} gap={gap} near={nearList} open={shown} onOpen={(next) => onOpen(next)} />
      {home && home.minutes > 0 && <p className="buoi__ve">{legText(home)}{byBoat(byId.get(home.from), byId.get(home.to)) ? ',' : ''} về {nameOf(home.to)}</p>}
    </div>
  );
}
