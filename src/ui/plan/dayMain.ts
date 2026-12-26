import type { Place } from '../../data/types';
import { isCustom, type Plan } from '../../lib/itinerary';
import { shortName } from '../../map/clusters';

const PREFIX = /^(vườn quốc gia|vườn sinh thái|khu du lịch sinh thái|khu du lịch|cánh đồng) /i;
/** Tên đủ nhận ra trong một ô hẹp: "Vườn quốc gia Yok Đôn: tour ngắm voi" thành "Yok Đôn". */
export const tinyName = (name: string): string => {
  const short = shortName(name).replace(PREFIX, '').replace(/^Bảo tàng Thế giới /, 'Bảo tàng ');
  return short.charAt(0).toUpperCase() + short.slice(1);
};

const RANK: Partial<Record<Place['category'], number>> = { 'ca-phe': 1, 'an-uong': 2, 'luu-tru': 3 };

/** Hai điểm nói lên một ngày: chỗ chơi trước quán, ở lâu trước, kể theo thứ tự đi. */
export function mainStops(plan: Plan, ids: string[], byId: Map<string, Place>): string[] {
  const stops = ids.flatMap((id) => (isCustom(plan, id) ? [] : (byId.get(id) ?? [])));
  const top = [...stops]
    .sort((a, b) => (RANK[a.category] ?? 0) - (RANK[b.category] ?? 0) || b.durationMin - a.durationMin)
    .slice(0, 2);
  const names = stops.filter((p) => top.includes(p)).map((p) => tinyName(p.name));
  // Ngày chỉ có việc riêng thì lấy tên việc.
  return names.length ? names : ids.slice(0, 2).map((id) => plan.custom[id as `c_${string}`]?.title ?? id);
}
