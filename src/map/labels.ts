/** Đặt tên bên cạnh cột mốc sao cho không đè lên cột hay tên khác (bản thiết kế mục 3, "Cột mốc"). */
import type { Pin } from './clusters';

type Box = [left: number, top: number, right: number, bottom: number];
/** Gần mép phải hơn mức này thì thử bên trái trước. */
const EDGE = 130;

const hits = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/** `x, y` là chân cột trên màn hình. Danh sách đã xếp theo thứ tự ưu tiên. */
export function placeLabels(entries: { pin: Pin; x: number; y: number }[], size: { width: number; height: number }) {
  const taken: Box[] = entries.map(({ pin, x, y }) => {
    const half = pin.wide || pin.selected ? 26 : 17;
    return [x - half, y - (pin.selected ? 48 : 38), x + half, y];
  });
  entries.forEach(({ pin, x, y }, i) => {
    // Ước lượng bề rộng chữ đậm 15px và chữ phụ 14px; đủ để tránh đè, không cần đo DOM.
    const width = Math.ceil(Math.max(pin.name.length * 8.6, pin.sub.length * 7.4));
    const height = pin.sub ? 36 : 18;
    const half = (taken[i][2] - taken[i][0]) / 2;
    const gap = half + 8;
    const boxes: Record<NonNullable<Pin['label']>, Box> = {
      phai: [x + gap, y - 19 - height / 2, x + gap + width, y - 19 + height / 2],
      trai: [x - gap - width, y - 19 - height / 2, x - gap, y - 19 + height / 2],
      duoi: [x - width / 2, y + 6, x + width / 2, y + 6 + height],
    };
    const order = size.width - x < EDGE ? (['trai', 'phai', 'duoi'] as const) : (['phai', 'trai', 'duoi'] as const);
    const inside = (b: Box) => b[0] >= 4 && b[2] <= size.width - 4;
    const side =
      order.find((s) => inside(boxes[s]) && taken.every((t, j) => j === i || !hits(boxes[s], t))) ??
      // Điểm đang chọn hoặc đang xem luôn phải có tên.
      (pin.selected || pin.focused ? (inside(boxes.duoi) ? 'duoi' : order[0]) : null);
    pin.label = side;
    if (side) taken.push(boxes[side]);
  });
}
