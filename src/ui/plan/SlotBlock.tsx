import { useEffect, useRef, useState } from 'react';
import type { Slot } from '../../data/types';
import { fmtMinutes } from '../../lib/format';
import { addCustom, MAX_CUSTOM, slotLoad, type DayNumber, type SlotKey } from '../../lib/itinerary';
import { fmtClock, SLOT_START, slotStart, slotTimeline } from '../../lib/timeline';
import { slotText, SLOT_NAME } from '../explore/planText';
import Icon from '../Icon';
import { useBoard } from './board';
import CustomItemForm from './CustomItemForm';
import LunchLink from './LunchLink';
import PlanItem from './PlanItem';

const TITLE: Record<Slot, string> = { sang: 'Sáng', trua: 'Trưa', chieu: 'Chiều', toi: 'Tối' };

export default function SlotBlock({ slotKey, orders }: { slotKey: SlotKey; orders: Map<string, number> }) {
  const { plan, places, byId, drive, edit, drag } = useBoard();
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
  const from = slotStart(plan, slotKey, places, drive);
  const home = load.legs.find((l) => l.to === 'bmt');
  const emptyNoon = slot === 'trua' && times.length === 0;
  const target = drag?.target?.slot === slotKey ? drag.target.index : null;
  const others = times.filter((t) => t.id !== drag?.id);
  const before = target === null ? undefined : others[target]?.id;
  const nameOf = (id: string) => (id === 'bmt' ? 'Buôn Ma Thuột' : (byId.get(id)?.name ?? id));

  return (
    // Cả khối buổi là chỗ thả, để thả lên tên buổi hay nút bên dưới vẫn vào buổi đó.
    <div className="buoi" data-drop={slotKey}>
      <div className={`buoi__dau${emptyNoon ? ' buoi__dau--trong' : ''}`}>
        <h4>{TITLE[slot]}</h4>
        {emptyNoon ? (
          <>
            {/* Sáng kéo quá 13:30 thì không còn giờ kết thúc để nói. */}
            <span>
              {from < SLOT_START.chieu ? `trống từ ${fmtClock(from)} đến ${fmtClock(SLOT_START.chieu)}` : `từ ${fmtClock(from)}, trống`}
            </span>
            <LunchLink />
          </>
        ) : (
          <>
            <span>từ {fmtClock(from)}</span>
            <span className="buoi__con">
              {times.length === 0 ? 'trống' : over > 0 ? '' : `còn ${fmtMinutes(-over)}`}
            </span>
          </>
        )}
      </div>
      {over > 0 && (
        <p className="buoi__qua">
          <Icon name="dong-ho" size={18} />
          <span>
            <b>Buổi này hơi dày: quá {fmtMinutes(over)}.</b> Chơi và lái hết {fmtMinutes(load.usedMin)}, buổi{' '}
            {SLOT_NAME[slot]} chỉ có {fmtMinutes(load.capacityMin)}.
          </span>
        </p>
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
              drive={leg && leg.minutes > 0 ? `${leg.minutes} phút lái từ ${nameOf(leg.from)}` : undefined}
              dropBefore={before === t.id}
            />
          );
        })}
      </ul>
      {home && home.minutes > 0 && <p className="buoi__ve">{home.minutes} phút lái về Buôn Ma Thuột</p>}
      {adding ? (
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
        <button type="button" ref={addButton} className={times.length ? 'nut-chu buoi__them' : 'buoi__trong'} onClick={() => setAdding(true)}>
          <Icon name="cong" size={20} />
          {times.length ? 'Thêm việc riêng' : 'Thêm quán ăn hoặc việc riêng'}
        </button>
      )}
    </div>
  );
}
