import type { KeyboardEvent, ReactNode } from 'react';
import { durationLabel } from '../../lib/format';
import { stayText } from '../../lib/placeText';
import { activeSlotKeys, isCustom, placeAt, stepPlace, type SlotKey } from '../../lib/itinerary';
import { addBeforeSunset } from '../../lib/sunset';
import { fmtClock, startNote, type TimelineEntry } from '../../lib/timeline';
import PlacePhoto from '../explore/PlacePhoto';
import Icon from '../Icon';
import { itemName, movedText, useBoard } from './board';
import ItemActions from './ItemActions';
import SwapList from './SwapList';

export interface PlanItemProps {
  id: string;
  /** Không có khi mục chưa xếp vào buổi nào. */
  time?: TimelineEntry;
  /** Số thứ tự trong ngày; mục riêng và mục chưa xếp không có. */
  order?: number;
  day?: number;
  /** "20 phút lái từ Buôn Ma Thuột". */
  drive?: string;
  /** Mục đang kéo sẽ rơi vào ngay trước mục này. */
  dropBefore?: boolean;
  /** Cảnh báo của riêng mục này. */
  warnings?: ReactNode;
}

export default function PlanItem({ id, time, order, day, drive, dropBefore, warnings }: PlanItemProps) {
  const board = useBoard();
  const { plan, byId, openId, drag } = board;
  const place = byId.get(id);
  const own = isCustom(plan, id);
  const name = itemName(plan, byId, id);
  const open = openId === id;
  const at = placeAt(plan, id);
  const tour = time && at && at !== 'unscheduled' ? startNote(place, at, time) : null;
  const stay = own ? `việc riêng, ${durationLabel(plan.custom[id].durationMin).replace('~', '')}` : place && (stayText(place) ?? 'nhận phòng');

  /** Mũi tên: lên, xuống trong ngày; trái, phải sang cùng buổi của ngày bên. */
  const onKeyDown = (e: KeyboardEvent) => {
    const at = placeAt(plan, id)!;
    let next = plan;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') next = stepPlace(plan, id, e.key === 'ArrowUp' ? -1 : 1);
    else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && at !== 'unscheduled') {
      const day = Number(at[0]) + (e.key === 'ArrowLeft' ? -1 : 1);
      const same = `${day}-${at.slice(2)}` as SlotKey;
      const keys = activeSlotKeys(plan.days);
      const to = keys.includes(same) ? same : keys.find((k) => k === `${day}-sang`);
      if (to) next = addBeforeSunset(plan, id, to, board.places);
    } else return;
    e.preventDefault();
    if (next === plan) return;
    const to = placeAt(next, id)!;
    board.move(id, next, to === at ? `Đã đưa ${name} ${e.key === 'ArrowUp' ? 'lên' : 'xuống'}.` : movedText(name, to));
  };

  return (
    <li className={`dong${board.added === id ? ' dong--moi' : ''}${drag?.id === id ? ' dong--keo' : ''}${dropBefore ? ' dong--truoc' : ''}`} data-item={id} onFocus={() => board.focusPlace(id)}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open || e.defaultPrevented) return;
        board.setOpenId(null);
        e.currentTarget.querySelector<HTMLElement>('[data-handle]')?.focus();
      }}
    >
      {drive && <p className="dong__lai">{drive}</p>}
      {/* Chạm vào dòng (ngoài các nút) là xem điểm đó trên bản đồ; bàn phím thì focus vào dòng là đủ. */}
      <div className="dong__hang" onClick={(e) => !(e.target as Element).closest('button') && board.focusPlace(id)}>
        {order ? (
          <span className={`moc moc--${day}`} aria-hidden="true">
            {order}
          </span>
        ) : (
          <span className="dong__cham" aria-hidden="true" />
        )}
        <div className="dong__chu">
          <p className="dong__luc">
            {time && <span className="dong__gio">{`${fmtClock(time.startMin)}–${fmtClock(time.leaveMin)}`}</span>}
            <span className="dong__lau">{stay}</span>
          </p>
          {own || place?.hidden ? (
            <span className="dong__ten">{name}</span>
          ) : (
            <button type="button" className="dong__ten" onClick={() => board.openPlace(id)}>
              {name}
            </button>
          )}
          {place?.hidden && <span className="dong__nhan">Chưa xác minh còn hoạt động, nên đổi điểm khác</span>}
          {place?.unverified && !place.hidden && <span className="dong__nhan">Chưa xác minh còn mở</span>}
          {place?.coordPrecision === 'xa' && <span className="dong__nhan">Vị trí ước chừng</span>}
          {tour && <p className={tour.warn ? 'dong__nghi' : 'dong__cho'}>{tour.text}</p>}
          {plan.notes[id] && <p className="dong__ghi">{plan.notes[id]}</p>}
        </div>
        {place && !own && <PlacePhoto place={place} variant="card" sizes="58px" />}
        <button
          type="button"
          className="dong__nam"
          data-handle={id}
          data-nodrag
          aria-expanded={open}
          aria-label={`Sửa ${name}`}
          title="Bấm để đổi, bỏ, ghi chú; giữ để kéo"
          onPointerDown={(e) => board.startDrag(e, id)}
          onContextMenu={(e) => e.preventDefault()}
          // `detail` 0 là bấm bằng bàn phím: không bao giờ là đuôi của một lần kéo.
          onClick={(e) => {
            if (board.wasDragged() && e.detail) return;
            board.setOpenId(open ? null : id);
          }}
          onKeyDown={onKeyDown}
        >
          <Icon name="keo" size={20} />
          <span>Sửa</span>
        </button>
      </div>
      {warnings}
      {board.swapId === id && <SwapList id={id} />}
      {open && <ItemActions id={id} />}
    </li>
  );
}
