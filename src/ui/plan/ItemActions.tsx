import { useEffect, useRef, useState } from 'react';
import {
  activeSlotKeys,
  isCustom,
  placeAt,
  setNote,
  stepPlace,
  updateCustom,
  type CustomId,
} from '../../lib/itinerary';
import { addBeforeSunset } from '../../lib/sunset';
import { slotText, type Where } from '../explore/planText';
import Icon from '../Icon';
import { itemName, movedText, useBoard } from './board';
import CustomItemForm from './CustomItemForm';

/** Mỗi lần đặt con trỏ vào ô ghi chú là một bước hoàn tác riêng. */
let typing = 0;

/** Các nút của một mục: thay cho kéo thả, và là chỗ viết ghi chú. */
export default function ItemActions({ id }: { id: string }) {
  const { plan, places, byId, edit, move, remove, pickSlot, setSwapId, setOpenId, readOnly } = useBoard();
  const [editing, setEditing] = useState(false);
  const session = useRef(++typing);
  const rename = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  useEffect(() => {
    if (!editing && wasEditing.current) rename.current?.focus();
    wasEditing.current = editing;
  }, [editing]);
  const endSession = () => {
    session.current = ++typing;
  };
  const name = itemName(plan, byId, id);
  const at = placeAt(plan, id)!;
  const place = byId.get(id);

  const step = (dir: 1 | -1, label: string) => {
    const next = stepPlace(plan, id, dir);
    return (
      <button
        type="button"
        className="nut-nho"
        disabled={next === plan}
        onClick={() => {
          const to = placeAt(next, id)!;
          move(id, next, to === at ? `Đã đưa ${name} ${label.toLowerCase()}.` : movedText(name, to));
        }}
      >
        <Icon name={dir < 0 ? 'len' : 'xuong'} size={18} />
        {label}
      </button>
    );
  };
  const send = (to: Where) => move(id, addBeforeSunset(plan, id, to, places), movedText(name, to));

  return (
    <div className="viecdong" data-nodrag>
      <div className="viecdong__nut">
        {step(-1, 'Lên')}
        {step(1, 'Xuống')}
        {isCustom(plan, id) ? (
          <label className="viecdong__chon">
            Chuyển sang buổi
            <select value={at} onChange={(e) => send(e.target.value as Where)}>
              {[...activeSlotKeys(plan.days), 'unscheduled' as const].map((k) => (
                <option key={k} value={k}>
                  {k === 'unscheduled' ? 'Chưa xếp' : slotText(k)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          place && (
            <>
              <button type="button" className="nut-nho" onClick={() => pickSlot(place)}>
                Đổi buổi
              </button>
              {at !== 'unscheduled' && (
                <button type="button" className="nut-nho" onClick={() => send('unscheduled')}>
                  Để chưa xếp
                </button>
              )}
            </>
          )
        )}
        {isCustom(plan, id) && !editing && (
          <button type="button" className="nut-nho" ref={rename} onClick={() => setEditing(true)}>
            Sửa tên, thời gian
          </button>
        )}
        {place && !isCustom(plan, id) && at !== 'unscheduled' && !readOnly && (
          <button
            type="button"
            className="nut-nho"
            onClick={() => {
              setSwapId(id);
              setOpenId(null);
            }}
          >
            Đổi chỗ tương tự
          </button>
        )}
        <button type="button" className="nut-nho nut-nho--bo" onClick={() => remove(id)}>
          Bỏ khỏi lịch
        </button>
      </div>
      {editing && isCustom(plan, id) && (
        <CustomItemForm
          initial={plan.custom[id]}
          submitLabel="Lưu"
          onCancel={() => setEditing(false)}
          onSubmit={(item) => {
            edit(updateCustom(plan, id as CustomId, item), `Đã sửa ${item.title.trim()}.`);
            setEditing(false);
          }}
        />
      )}
      <label className="viecdong__ghi">
        Ghi chú cho {name}
        <textarea
          rows={2}
          maxLength={300}
          value={plan.notes[id] ?? ''}
          onFocus={endSession}
          onBlur={endSession}
          onChange={(e) => edit(setNote(plan, id, e.target.value), 'Đã sửa ghi chú.', `note:${id}:${session.current}`)}
        />
      </label>
    </div>
  );
}
