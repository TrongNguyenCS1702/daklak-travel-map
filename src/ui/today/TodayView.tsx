/** Màn "Hôm nay": đang ở đâu, mấy giờ đi, đi đâu. Ngoài ngày đi thì xem thử từng ngày. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BMT_ORIGIN, type Place } from '../../data/types';
import { driveMinutes } from '../../lib/driveTime';
import { freeTime, type FreeIdea } from '../../lib/freeTime';
import { isCustom, movePlace, removeFromPlan, type DayNumber, type Plan, type SlotKey } from '../../lib/itinerary';
import { readTodayRaw, storeToday } from '../../lib/storage';
import { arrived, cancelTrip, departFor, headingTo, markDone, notYet, nowhereYet, placedAt, previewState, scheduledState, todayNow, undoDone, type TodayLog } from '../../lib/today';
import { useOnline } from '../../offline/useOnline';
import Icon from '../Icon';
import Actions from './Actions';
import AskWhere from './AskWhere';
import Circle, { useSettling } from './Circle';
import Column from './Column';
import { asleep, needsWarning } from './wording';
import FreeBlock from './FreeBlock';
import LateBlock, { type LateTour } from './LateBlock';
import { nowParts, systemClock, useNow, type Clock } from './now';
import Preview from './Preview';
import ShortStayNote from './ShortStayNote';
import StopList from './StopList';
import { addedText } from '../plan/board';
import './today.css';

const FRESH_MIN = 5;

export interface TodayViewProps {
  plan: Plan;
  places: Place[];
  drive?: (a: string, b: string) => number;
  liked?: ReadonlySet<string>;
  clock?: Clock;
  /** Lịch được gửi tới: chỉ xem, không đụng tới nhật ký của mình. */
  readOnly?: boolean;
  onChange: (plan: Plan, label: string) => unknown;
  onOpenPlace: (id: string) => void;
  /** Mở một ngày trong Cả chuyến. */
  onAllTrip: (day: DayNumber) => void;
  /** Mở gợi ý của một buổi trong Cả chuyến. */
  onMore?: (slot: SlotKey) => void;
  /** Ngày đang bày, để bản đồ vẽ đúng tuyến. */
  onDay?: (day: DayNumber) => void;
}

export default function TodayView(props: TodayViewProps) {
  const { plan, places, drive = driveMinutes, liked, clock = systemClock, onOpenPlace, onDay, readOnly = false } = props;
  const [now, refresh] = useNow(clock);
  const online = useOnline();
  const [picked, setPicked] = useState<DayNumber>(1);
  const ctx = { places, drive, liked };
  const { state, log } = todayNow(plan, nowParts(now), readOnly ? null : readTodayRaw(), ctx);
  const preview = state.phase !== 'dang-di';
  /** Mở giữa ngày mà chưa bấm gì: các điểm để trả lời "đang ở đâu". */
  const asking = !readOnly && state.phase === 'dang-di' ? state.ask : undefined;
  // Không biết người ta đang ở đâu (chưa trả lời, hay lịch được gửi): bày điểm đúng giờ theo lịch, không đo trễ.
  const byPlan = readOnly || !!asking;
  const view =
    state.phase !== 'dang-di' ? previewState(plan, picked, ctx) : byPlan ? scheduledState(plan, state.day, state.nowMin, ctx) : state;
  const [elsewhere, setElsewhere] = useState(false);
  const clockMin = () => nowParts(clock()).min;
  /** Xem thử và lịch được gửi thì không ghi gì. */
  const writes = !preview && !readOnly;
  const save = (next: TodayLog) => {
    if (!writes || next === log) return;
    storeToday(next);
    refresh();
  };
  // Nút vừa bấm biến mất theo: đưa tiêu điểm bàn phím về ô tròn, không có thì dòng đang ở.
  const added = useRef(false);
  const top = useRef<HTMLDivElement>(null);
  const refocus = useRef(false);
  const takeBack = (next: TodayLog) => {
    refocus.current = true;
    save(next);
  };
  // Vừa thêm một chỗ: nó thành điểm kế, đưa tiêu điểm về cột.
  useLayoutEffect(() => {
    if (!added.current) return;
    added.current = false;
    top.current?.parentElement?.querySelector<HTMLElement>('.cot')?.focus();
  }, [plan]);
  useLayoutEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    (top.current?.querySelector<HTMLElement>('.hn__tron') ?? top.current?.querySelector('p'))?.focus();
  });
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
  const road = !preview && view.onRoadEta !== null;
  const missed = preview ? [] : view.missed.map((i) => stops[i]);
  const later = stops.filter((s) => !s.done && s !== next && s !== current && !missed.includes(s));
  const passed = preview ? [] : stops.filter((s) => (byPlan ? s.done : log.qua?.includes(s.id)));
  const order = stops.map((s) => s.id);
  // Câu trả lời "đang ở đâu" còn hoàn tác được tới khi đánh dấu xong điểm nào đó, kể cả sau khi tải lại.
  const answer = !writes || !log.hoi || log.done.length
    ? null
    : log.at ? `Tính từ ${nameOf(log.at)}.` : log.to ? `Đang trên đường tới ${nameOf(log.to)}.` : 'Bạn chưa đi đâu cả.';
  const late = writes && !asking && next && needsWarning(view);
  // Mỗi phút tính lại một lần là đủ; thử gợi ý vào lịch là phần tốn.
  const free = useMemo(
    () => (writes && !late && !asking ? freeTime(plan, view, ctx) : undefined),
    [writes, late, !asking, plan, places, liked, day, view.idle?.from, view.idle?.finishMin ?? view.nowMin, view.nextIndex, view.leaveByMin, view.lateMin],
  );
  /** Điểm vừa đánh dấu xong, còn mời hoàn tác suốt ngày. */
  const finished = writes ? [...log.done].reverse().find((id) => stops.some((s) => s.id === id)) : undefined;
  // Mới xong và chưa làm gì khác thì là dải nổi bật, sau đó thu thành một dòng.
  const since = log.leftAt === undefined ? null : (((view.nowMin - log.leftAt) % 1440) + 1440) % 1440;
  const fresh = since !== null && since < FRESH_MIN && !log.at && (!log.to || log.from === finished);
  const undo = () => takeBack(undoDone(log, finished!));

  /** Trả lời "đang ở đâu": từ danh sách, hay ngay trên thẻ (bấm Chỉ đường, chạm ô tròn). */
  const reply = (next: TodayLog) => {
    setElsewhere(false);
    takeBack(next);
  };
  const circle = current
    ? { label: `Đã xong ${nameOf(current.id)}`, act: () => save(markDone(log, current.id, clockMin())) }
    : !preview && next
      ? { label: `Đã tới ${nameOf(next.id)}`, act: () => (asking ? reply(placedAt(log, order, next.id)) : save(arrived(log, next.id, clockMin(), next.driveMin))) }
      : null;
  const where = current
    ? ['Đang ở', nameOf(current.id)]
    : preview
      ? ['Xuất phát từ', view.from === BMT_ORIGIN.id ? 'Buôn Ma Thuột' : nameOf(view.from)]
      : next
        ? [road ? 'Đang tới' : stops.some((s) => s.done) ? 'Điểm kế' : 'Điểm đầu', nameOf(next.id)]
        : null;
  /** Đường lui khi trạng thái nói sai. */
  const notThere =
    current && view.inferred
      ? { label: 'Chưa tới', act: () => save(notYet(log, clockMin(), current.driveMin)) }
      : road
        ? { label: 'Chưa đi', act: () => takeBack(cancelTrip(log)) }
        : null;
  // Nút lui đổi nghĩa ngay tại chỗ ("Chưa tới" thành "Chưa đi"): chạm đúp không được huỷ luôn chuyến.
  const settling = useSettling(notThere?.label);

  const add = (idea: FreeIdea) => {
    added.current = true;
    props.onChange(idea.plan, addedText(nameOf(idea.id), free!.slot));
  };
  // Tour trễ: điểm trong buổi sáng mà đi tiếp thì không kịp giờ chạy.
  const missedTour = late && view.tourMissed ? view.tourMissed.id : undefined;
  const lateTour = (id: string): LateTour => {
    const place = byId.get(id)!;
    const at = place.afternoonAt?.replace(/^0/, '');
    const slot = `${day}-chieu` as SlotKey;
    const [h, m] = (place.afternoonAt ?? '0:0').split(':').map(Number);
    // Chỉ mời khi lịch có buổi chiều và đi ngay còn kịp chuyến chiều.
    const reachable = slot in plan.slots && view.nowMin + drive(view.from, id) <= h * 60 + m;
    return {
      phone: place.phone,
      afternoon: at,
      ...(at && reachable && !readOnly && { onMove: () => props.onChange(movePlace(plan, id, slot, 0), `Đã chuyển tour sang chiều Ngày ${day}.`) }),
    };
  };
  const drop = (id: string) => props.onChange(removeFromPlan(plan, id), `Đã bỏ ${nameOf(id)} khỏi Ngày ${day}.`);

  return (
    <div className={`hn hn--${day}`}>
      <h2 className="sr-only">Hôm nay</h2>
      <div className="hn__cuon">
        {state.phase !== 'dang-di' && (
          <Preview phase={state.phase} plan={plan} day={day} onDay={setPicked} onDate={props.onChange} />
        )}
        <div className="hn__da" role="status">
          {answer && (
            <>
              <p>{answer}</p>
              <button type="button" aria-label="Hoàn tác câu trả lời" onClick={() => takeBack({ date: log.date, done: [] })}>
                Hoàn tác
              </button>
            </>
          )}
          {finished && fresh && (
            <>
              <p>Đã xong {nameOf(finished)}.</p>
              <button type="button" onClick={undo}>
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
            <div ref={top} className={`hn__o${where ? '' : ' hn__o--trong'}`}>
              {writes && circle && <Circle label={circle.label} onTap={circle.act} />}
              <p tabIndex={-1}>
                {where && (
                  <>
                    {where[0]} <b>{where[1]}</b>
                  </>
                )}
              </p>
              {writes && notThere && (
                <button type="button" className="hn__lui" onClick={() => !settling.current && notThere.act()}>
                  {notThere.label}
                </button>
              )}
              <span className="hn__so">Ngày {day}</span>
            </div>
            <div className="hn__trai">
              <Column view={view} quietClosed={!!late} preview={preview || (byPlan && 'theo-lich')} leftAt={log.leftAt} nameOf={nameOf} placeOf={placeOf} onOpenPlace={onOpenPlace} />
              {asking && (
                <div className="hn__khac">
                  <button type="button" aria-expanded={elsewhere} onClick={() => setElsewhere((v) => !v)}>
                    Bạn đang ở chỗ khác?
                    <Icon name={elsewhere ? 'len' : 'xuong'} size={20} />
                  </button>
                  {elsewhere && (
                    <AskWhere
                      ids={asking}
                      nameOf={nameOf}
                      onNowhere={() => reply(nowhereYet(log))}
                      onHere={(id) => reply(placedAt(log, order, id))}
                      onTheWay={(id) => reply(headingTo(log, order, id, clockMin()))}
                    />
                  )}
                </div>
              )}
              {!online && <p className="hn__mang">Đang mất mạng. Lịch vẫn dùng được. Chỉ đường cần bản đồ Google đã tải sẵn.</p>}
            </div>
            <div className="hn__phai">
              {!preview && view.shortStay && next && (
                <ShortStayNote stay={view.shortStay} next={nameOf(next.id)} nameOf={nameOf} onDrop={readOnly ? undefined : drop} />
              )}
              {late && <LateBlock view={view} nameOf={nameOf} onDrop={readOnly ? undefined : drop} tour={missedTour ? lateTour(missedTour) : undefined} />}
              {free && next && (
                <FreeBlock
                  free={free}
                  next={nameOf(next.id)}
                  placeOf={placeOf}
                  onAdd={add}
                  onOpenPlace={onOpenPlace}
                  onMore={props.onMore && (() => props.onMore!(free.slot))}
                />
              )}
              <StopList title="Sau đó" stops={later} nameOf={nameOf} placeOf={placeOf} onOpenPlace={onOpenPlace} />
              {finished && !fresh && (
                <p className="hn__vua">
                  Vừa xong {nameOf(finished)}.{' '}
                  <button type="button" onClick={undo}>
                    Hoàn tác
                  </button>
                </p>
              )}
              <StopList title="Chưa ghé" timeless stops={missed} nameOf={nameOf} placeOf={placeOf} onOpenPlace={onOpenPlace} />
              <StopList title="Trước đó" timeless stops={passed} nameOf={nameOf} placeOf={placeOf} onOpenPlace={onOpenPlace} />
            </div>
          </div>
        )}
      </div>
      {stops.length > 0 && (
        <Actions
          place={next ? placeOf(next.id) : null}
          called={next !== null && next.id === missedTour}
          bed={!next && view.to !== BMT_ORIGIN.id ? byId.get(view.to) : undefined}
          asleep={!preview && asleep(view)}
          onDepart={() => writes && (asking && next ? reply(headingTo(log, order, next.id, clockMin())) : save(departFor(log, view, clockMin())))}
          onDoneOwn={readOnly ? undefined : () => save(markDone(asking ? placedAt(log, order, next!.id) : log, (current ?? next)!.id, clockMin()))}
        />
      )}
    </div>
  );
}
