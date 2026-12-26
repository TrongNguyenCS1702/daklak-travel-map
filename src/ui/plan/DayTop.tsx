/** Đầu mỗi ngày: tóm tắt, chỗ cần sửa, lái nhiều, nút sắp lại. */
import { useRef } from 'react';
import type { DayView } from '../../lib/dayView';
import { fmtMinutes } from '../../lib/format';
import type { DayNumber } from '../../lib/itinerary';
import { fmtClock } from '../../lib/timeline';
import Icon from '../Icon';
import { itemName, useBoard } from './board';
import { costText, reorderText, warningText } from './dayText';
import { WarningBox } from './Warning';

export default function DayTop({ day, view }: { day: DayNumber; view: DayView }) {
  const { plan, byId, edit, drag, readOnly, focusAfter } = useBoard();
  const box = useRef<HTMLDivElement>(null);
  const { summary, warnings, reorder, sunsetMin, times } = view;
  const problems = warnings.filter((w) => w.kind === 'dong-cua' || (w.kind === 'qua-gio' && !w.minor));
  const long = warnings.find((w) => w.kind === 'lai-nhieu');
  const first = () => {
    const found = box.current?.closest('.ngay')?.querySelector<HTMLElement>('.bao--nang');
    found?.scrollIntoView?.({ block: 'center' });
    found?.focus({ preventScroll: true });
  };
  const saved = reorder && fmtMinutes(reorder.savedMin);
  // Chỗ ngủ không tính vào "Vé và món"; việc riêng không có trong `byId`.
  const stops = [...times.keys()].filter((id) => byId.has(id) && byId.get(id)!.category !== 'luu-tru').length;

  return (
    <div ref={box}>
      {times.size > 0 && (
        <p className="tom">
          {summary.driveMin > 0 && <b>Lái {fmtMinutes(summary.driveMin)}. </b>}
          {costText(summary.cost, stops)}{' '}
          {sunsetMin !== null && (
            <span className="tom__lan">
              <Icon name="mat-troi" size={16} />
              Mặt trời lặn {fmtClock(sunsetMin)}
            </span>
          )}
        </p>
      )}
      {problems.length > 0 && (
        <button type="button" className="nut-chu tom__sua" onClick={first}>
          <Icon name="canh-bao" size={20} />
          Xem {problems.length} chỗ cần sửa
        </button>
      )}
      {long && <WarningBox icon="o-to" text={warningText(long, plan, day)} />}
      {reorder && !drag && !readOnly && (
        <button
          type="button"
          className="saplai"
          onClick={() => {
            // Chỉ lấy thứ tự: ghi chú gõ sau lúc tính vẫn còn.
            if (edit({ ...plan, slots: reorder.plan.slots }, `Đã sắp lại Ngày ${day}, đỡ ${saved} lái.`)) focusAfter(`.ngay--${day} h3`);
          }}
        >
          <Icon name="sap" size={22} />
          <b>
            Sắp lại<span className="saplai__dai"> cho gần</span>, đỡ {saved} lái
          </b>
          <span>{reorderText(plan, reorder.plan, day, (id) => itemName(plan, byId, id))}</span>
        </button>
      )}
    </div>
  );
}
