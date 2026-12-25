/** Chỗ ngủ xếp theo giá một đêm thấp nhất, lấy từ dữ liệu điểm. */
import { PLACES } from '../../data/places';
import { priceText } from '../../lib/placeText';

const beds = PLACES.filter((p) => p.category === 'luu-tru' && !p.hidden);
const from = (id: (typeof beds)[number]) => id.priceFrom ?? id.priceTo;
const GROUPS = [
  { title: 'Dưới 500.000đ một đêm', min: 0, max: 500_000 },
  { title: '500.000đ tới 1,5 triệu một đêm', min: 500_000, max: 1_500_000 },
  { title: 'Từ 1,5 triệu một đêm', min: 1_500_000, max: Infinity },
].map(({ title, min, max }) => ({
  title,
  places: beds.filter((p) => from(p) !== undefined && from(p)! >= min && from(p)! < max).sort((a, b) => from(a)! - from(b)!),
}));
GROUPS.push({ title: 'Chưa có giá, gọi hỏi', places: beds.filter((p) => from(p) === undefined) });

export default function StayByPrice({ onOpenPlace }: { onOpenPlace: (id: string) => void }) {
  return (
    <div className="cn-khoi cn-gia-ngu">
      <h5>Theo giá một đêm</h5>
      <p className="cn-phu">Giá thấp nhất đang biết, để so sánh. Giá tháng 1 có thể khác.</p>
      {GROUPS.filter((g) => g.places.length).map((g) => (
        <div key={g.title}>
          <h6>{g.title}</h6>
          <ul aria-label={g.title}>
            {g.places.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => onOpenPlace(p.id)}>
                  <b>{p.name}</b>
                  {priceText(p) && <span>{priceText(p)!.replace(' một phòng một đêm', '')}</span>}
                  {p.unverified && <span>Chưa xác minh còn mở</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
