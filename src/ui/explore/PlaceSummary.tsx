/** Hàng tóm tắt ngay dưới tên: giờ mở, giá hoặc vé, giờ nắng đẹp. Chỉ nói cái đang có, mỗi mẩu một dòng. */
import lights from 'virtual:gio-nang';
import type { Place } from '../../data/types';
import { priceText } from '../../lib/placeText';
import Icon, { type IconName } from '../Icon';

const DAY = ['Chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy'];
/** Dữ liệu ghi mở tới nửa đêm là 23:59. */
const span = (from: string, to: string) => `${from}–${to === '23:59' ? '24:00' : to}`;

export function hoursShort({ hours, open }: Pick<Place, 'hours' | 'open'>): string | null {
  // Giờ khác nhau theo thứ: dòng chữ gốc quá dài, ghép lại từ giờ đã tách.
  if (open?.some((o) => o.days)) {
    const closed = DAY.filter((_, d) => !open.some((o) => !o.days || o.days.includes(d)));
    const off = closed.length ? `, nghỉ ${closed.join(', ')}` : '';
    const spans = [...new Set(open.map((o) => span(o.from, o.to)))];
    const sameEveryDay = open.every((o) => String(o.days) === String(open[0].days));
    return sameEveryDay ? `${spans.join(', ')}${off}` : `Mở từ ${open.map((o) => o.from).sort()[0]}${off}`;
  }
  if (!hours) return null;
  if (hours === 'Cả ngày') return 'Mở cả ngày';
  const found = /(\d\d:\d\d)\s*[-–]\s*(\d\d:\d\d)/.exec(hours);
  // "Nửa ngày 08:00–11:00 hoặc …": lấy khoảng rộng nhất đã tách sẵn.
  if (open?.length === 1) return `Mở ${hours.startsWith('Khoảng') ? 'khoảng ' : ''}${span(open[0].from, open[0].to)}`;
  return found ? `Mở ${hours.startsWith('Khoảng') ? 'khoảng ' : ''}${span(found[1], found[2])}` : null;
}

export function priceShort(place: Pick<Place, 'category' | 'priceFrom' | 'priceTo' | 'ticket'>): string | null {
  // Viết gọn, khác câu ở mục "Giá tham khảo" bên dưới.
  const price = priceText(place);
  if (price) return price.replace(' một phòng một đêm', '/đêm').replace(' một người', '/người');
  // Con số (hay chữ "miễn phí") đứng đầu câu vé là con số chính.
  const found = /miễn phí|(khoảng )?(\d[\d.]*(?:-\d[\d.]*)?đ)/i.exec(place.ticket ?? '');
  if (!found) return null;
  if (!found[2]) return 'Vé: miễn phí';
  const sum = found[2].replace('-', '–');
  if (/tour/i.test(place.ticket!.slice(0, found.index))) return `Tour từ ${sum}`;
  return `Vé ${found[1]?.toLowerCase() ?? ''}${sum}`;
}

/** Bỏ ý phụ sau dấu ";" hay ", lúc …" để vừa một dòng; câu đầy đủ vẫn ở mục Góc chụp. */
export const lightShort = (light: string): string => light.split(/;|, lúc /)[0];

export default function PlaceSummary({ place }: { place: Place }) {
  const light = lights[place.id];
  const lines = [
    ['dong-ho', hoursShort(place)],
    ['chuan-bi', priceShort(place)],
    ['mat-troi', light ? `Nắng đẹp: ${lightShort(light)}` : null],
  ].filter((l): l is [IconName, string] => !!l[1]);
  if (!lines.length) return null;
  return (
    <ul className="ct__tomtat">
      {lines.map(([icon, text]) => (
        <li key={icon}>
          <Icon name={icon} size={18} />
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}
