/** Màn "Hôm nay": đang ở đâu, mấy giờ đi, đi đâu. Ngoài ngày đi thì xem thử từng ngày. */
import { useEffect, useState } from 'react';
import type { Place } from '../../data/types';
import { driveMinutes } from '../../lib/driveTime';
import { isCustom, removeFromPlan, type DayNumber, type Plan } from '../../lib/itinerary';
import { readTodayRaw } from '../../lib/storage';
import { fmtClock } from '../../lib/timeline';
import { arrived, departFor, markDone, previewState, todayNow } from '../../lib/today';
import { useOnline } from '../../offline/useOnline';
import Icon from '../Icon';
import Actions from './Actions';
import Column from './Column';
import { LATE_FROM } from './wording';
import LateBlock from './LateBlock';
import { nowParts, systemClock, useNow, type Clock } from './now';
import Preview from './Preview';
import { useTodayLog } from './useTodayLog';
import './today.css';

export interface TodayViewProps {
  plan: Plan;
  places: Place[];
  drive?: (a: string, b: string) => number;
  liked?: ReadonlySet<string>;
  clock?: Clock;
  onChange: (plan: Plan, label: string) => unknown;
  onOpenPlace: (id: string) => void;
  /** Mở một ngày trong Cả chuyến. */
  onAllTrip: (day: DayNumber) => void;
  /** Ngày đang bày, để bản đồ vẽ đúng tuyến. */
  onDay?: (day: DayNumber) => void;
}

export default function TodayView(props: TodayViewProps) {
  const { plan, places, drive = driveMinutes, liked, clock = systemClock, onOpenPlace, onDay } = props;
  const [now, refresh] = useNow(clock);
  const online = useOnline();
  const [picked, setPicked] = useState<DayNumber>(1);
  const ctx = { places, drive, liked };
  const { state, log } = todayNow(plan, nowParts(now), readTodayRaw(), ctx);
  const preview = state.phase !== 'dang-di';
  const view = state.phase === 'dang-di' ? state : previewState(plan, picked, ctx);
  const clockMin = () => nowParts(clock()).min;
  const { save, undoable } = useTodayLog(log, view, clockMin, refresh);
  useEffect(() => onDay?.(view.day), [view.day, onDay]);

  const byId = new Map(places.map((p) => [p.id, p]));
  const placeOf = (id: string) => {
    const p = isCustom(plan, id) ? undefined : byId.get(id);
    return p && !p.hidden ? p : undefined;
  };
  const nameOf = (id: string) => (isCustom(plan, id) ? plan.custom[id].title : (byId.get(id)?.name ?? id));

  const { day, stops } = view;
  // Xem thử là chưa đi đâu cả.
  const current = preview || view.currentIndex === null ? null : stops[view.currentIndex];
  const next = view.nextIndex === null ? null : stops[view.nextIndex];
  const heading = !preview && !current && next && (view.onRoadEta !== null || stops.some((s) => s.done));
  const later = stops.filter((s) => !s.done && s !== next && s !== current);
  const late = !preview && next && view.lateMin >= LATE_FROM;

  const circle = current
    ? { label: `Đã xong ${nameOf(current.id)}`, act: () => save(markDone(log, current.id, clockMin())) }
    : heading
      ? { label: `Đã tới ${nameOf(next.id)}`, act: () => save(arrived(log, clockMin(), next.driveMin)) }
      : null;
  const where = current
    ? ['Đang ở', nameOf(current.id)]
    : heading
      ? ['Đang tới', nameOf(next.id)]
      : next
        ? ['Xuất phát từ', 'Buôn Ma Thuột']
        : null;

  const drop = (id: string) => props.onChange(removeFromPlan(plan, id), `Đã bỏ ${nameOf(id)} khỏi Ngày ${day}.`);

  return (
    <div className={`hn hn--${day}`}>
      <h2 className="sr-only">Hôm nay</h2>
      <div className="hn__cuon">
        {state.phase !== 'dang-di' && (
          <Preview phase={state.phase} plan={plan} day={day} onDay={setPicked} onDate={props.onChange} />
        )}
        <div className="hn__da" role="status">
          {undoable && (
            <>
              <p>Đã xong {nameOf(undoable.id)}.</p>
              <button type="button" onClick={undoable.undo}>
                Hoàn tác
              </button>
            </>
          )}
        </div>
        {!stops.length ? (
          <div className="hn__trong">
            <p>{preview ? `Ngày ${day}` : 'Hôm nay'} chưa có gì trong lịch</p>
            <button type="button" className="btn btn--phu" onClick={() => props.onAllTrip(day)}>
              Mở Ngày {day} trong Cả chuyến
            </button>
          </div>
        ) : (
          <div className="hn__luoi">
            <div className={`hn__o${where ? '' : ' hn__o--trong'}`}>
              {circle && (
                <button type="button" className="hn__tron" aria-label={circle.label} onClick={circle.act}>
                  <span>
                    <Icon name="xong" size={20} />
                  </span>
                </button>
              )}
              <p>
                {where && (
                  <>
                    {where[0]} <b>{where[1]}</b>
                  </>
                )}
              </p>
              <span className="hn__so">Ngày {day}</span>
            </div>
            <div className="hn__trai">
              <Column view={view} quietClosed={!!late} preview={preview} leftAt={log.leftAt} nameOf={nameOf} placeOf={placeOf} onOpenPlace={onOpenPlace} />
              {!online && <p className="hn__mang">Đang mất sóng. Lịch vẫn dùng được. Chỉ đường cần bản đồ Google đã tải sẵn.</p>}
            </div>
            <div className="hn__phai">
              {late && <LateBlock view={view} nameOf={nameOf} onDrop={drop} />}
              {later.length > 0 && (
                <div className="hn__sau">
                  <h3>Sau đó</h3>
                  <ul>
                    {later.map((s) => (
                      <li key={s.id}>
                        <time>{fmtClock(s.projectedStartMin)}</time>
                        {placeOf(s.id) ? (
                          <button type="button" onClick={() => onOpenPlace(s.id)}>
                            {nameOf(s.id)}
                          </button>
                        ) : (
                          <span>{nameOf(s.id)}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      {stops.length > 0 && (
        <Actions
          place={next ? placeOf(next.id) : null}
          onDepart={() => !preview && save(departFor(log, view, clockMin()))}
          onDoneOwn={() => !preview && save(markDone(log, (current ?? next)!.id, clockMin()))}
        />
      )}
    </div>
  );
}
