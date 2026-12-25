/** Ô cảnh báo: nặng (đỏ) cho việc làm hỏng lịch, nhẹ (vàng) cho điều nên biết. Nút sửa chỉ có khi sửa được. */
import type { ReactNode } from 'react';
import type { DayWarning } from '../../lib/daySummary';
import { removeFromPlan, type DayNumber } from '../../lib/itinerary';
import Icon, { type IconName } from '../Icon';
import { itemName, useBoard } from './board';
import { warningText, type WarningText } from './dayText';

export function WarningBox({ heavy, icon, text, children }: { heavy?: boolean; icon: IconName; text: WarningText; children?: ReactNode }) {
  return (
    <div className={`bao bao--${heavy ? 'nang' : 'nhe'}`} tabIndex={-1} data-bao data-nodrag>
      <Icon name={icon} size={20} />
      <p>
        <b>{text.title}</b> {text.detail}
      </p>
      {children && <div className="bao__nut">{children}</div>}
    </div>
  );
}

type Over = Extract<DayWarning, { kind: 'qua-gio' }>;

export function OverWarning({ warning, day, detail, swappable }: { warning: Over; day: DayNumber; detail: string; swappable: boolean }) {
  const { plan, byId, canFix, remove, swapId, setSwapId } = useBoard();
  const { dropId } = warning;
  return (
    <WarningBox heavy icon="canh-bao" text={{ ...warningText(warning, plan, day), detail }}>
      {canFix && dropId && removeFromPlan(plan, dropId) !== plan && (
        <button type="button" className="nut-nho bao__sua" onClick={() => remove(dropId)}>
          Bỏ {itemName(plan, byId, dropId)}
        </button>
      )}
      {canFix && dropId && swappable && (
        <button type="button" className="nut-nho bao__sua" aria-expanded={swapId === dropId} onClick={() => setSwapId(swapId === dropId ? null : dropId)}>
          Đổi chỗ tương tự
        </button>
      )}
    </WarningBox>
  );
}
