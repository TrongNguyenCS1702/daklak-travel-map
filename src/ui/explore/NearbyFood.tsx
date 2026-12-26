/** Chỗ ăn gần điểm đang xem, xếp theo giờ lái từ chính điểm đó. */
import type { Place } from '../../data/types';
import { fmtMinutes } from '../../lib/format';
import { addToSlot, emptyPlan, placeAt, type Plan, type SlotKey } from '../../lib/itinerary';
import { mealsNear } from '../../lib/suggest';
import { travelText } from '../../lib/travelText';

export interface NearbyFoodProps {
  place: Place;
  plan: Plan;
  known: Place[];
  drive: (a: string, b: string) => number;
  onOpenPlace: (id: string) => void;
}

/** Xa hơn chừng này phút thì không còn là "gần đây". */
const NEAR_MIN = 25;

export default function NearbyFood({ place, plan, known, drive, onOpenPlace }: NearbyFoodProps) {
  if (place.category === 'an-uong') return null;
  const at = placeAt(plan, place.id);
  const slot = at && at !== 'unscheduled' ? at.split('-')[1] : place.bestSlot;
  const dinner = slot === 'chieu' || slot === 'toi';
  const day = at && at !== 'unscheduled' ? at.split('-')[0] : '1';
  // Một lịch tạm chỉ có điểm này ngay trước bữa: `mealsNear` tính giờ lái và giờ mở từ đó.
  const alone = addToSlot({ ...emptyPlan(plan.days), startDate: plan.startDate }, place.id, `${day}-${dinner ? 'chieu' : 'sang'}` as SlotKey);
  // Đã xếp theo giờ lái, gần trước.
  const all = mealsNear(alone, `${day}-${dinner ? 'toi' : 'trua'}` as SlotKey, { places: known, drive }, known.length);
  if (!all.length) return null;
  const near = all.filter((m) => m.driveMin <= NEAR_MIN).slice(0, 3);
  const found = near.length ? near : all.slice(0, 1);
  // Quán biết chắc đang mở đứng trước; trong mỗi nhóm vẫn gần trước.
  found.sort((a, b) => Number(!!a.unsure) - Number(!!b.unsure));
  const byId = new Map(known.map((p) => [p.id, p]));
  return (
    <>
      <h3>Ăn gì gần đây</h3>
      <p className="ct__phu">{near.length ? `Cho bữa ${dinner ? 'tối' : 'trưa'}, tính từ đây.` : 'Quanh đây chưa biết quán nào.'}</p>
      <ul className="ct__quan" aria-label="Ăn gì gần đây">
        {found.map(({ placeId, driveMin, unsure }) => {
          const food = byId.get(placeId)!;
          return (
            <li key={placeId}>
              <button type="button" data-id={placeId} onClick={() => onOpenPlace(placeId)}>
                <b>{near.length ? food.name : `Gần nhất: ${food.name}`}</b>
                <span>{[travelText(fmtMinutes(driveMin), place, food), food.dishes?.slice(0, 2).join(', ')].filter(Boolean).join(' · ')}</span>
                {unsure && <span>{food.phone ? 'Chưa rõ giờ mở, gọi hỏi trước' : 'Chưa rõ giờ mở'}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
