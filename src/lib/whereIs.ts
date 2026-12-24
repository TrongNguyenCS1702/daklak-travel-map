import type { Plan } from './itinerary';

const SLOT_NAME = { sang: 'sáng', chieu: 'chiều', toi: 'tối' } as const;

/** Chữ chỉ chỗ của một điểm trong lịch, null nếu chưa có. */
export function whereIs(plan: Plan, id: string): string | null {
  if (plan.unscheduled.includes(id)) return 'mục “Chưa xếp” (các buổi đã đầy)';
  for (const [k, l] of Object.entries(plan.slots)) {
    if (l?.includes(id)) {
      const [d, s] = k.split('-');
      return `buổi ${SLOT_NAME[s as keyof typeof SLOT_NAME]} ngày ${d}`;
    }
  }
  return null;
}
