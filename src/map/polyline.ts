/** Đường đi nén theo "encoded polyline" (5 chữ số thập phân) và rút gọn điểm. Dùng cả lúc build lẫn lúc chạy. */
type LngLat = [number, number];
const SCALE = 1e5;

function encodeValue(v: number): string {
  let n = v < 0 ? ~(v << 1) : v << 1;
  let out = '';
  while (n >= 0x20) {
    out += String.fromCharCode((0x20 | (n & 0x1f)) + 63);
    n >>>= 5;
  }
  return out + String.fromCharCode(n + 63);
}

export function encodeLine(points: LngLat[]): string {
  let lat = 0;
  let lng = 0;
  let out = '';
  for (const [x, y] of points) {
    const a = Math.round(y * SCALE);
    const b = Math.round(x * SCALE);
    out += encodeValue(a - lat) + encodeValue(b - lng);
    lat = a;
    lng = b;
  }
  return out;
}

export function decodeLine(text: string): LngLat[] {
  const out: LngLat[] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  const next = () => {
    let shift = 0;
    let n = 0;
    let byte: number;
    do {
      byte = text.charCodeAt(i++) - 63;
      n |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return n & 1 ? ~(n >> 1) : n >> 1;
  };
  while (i < text.length) {
    lat += next();
    lng += next();
    out.push([lng / SCALE, lat / SCALE]);
  }
  return out;
}

/** Douglas–Peucker, sai số tính bằng mét. */
export function simplify(points: LngLat[], toleranceM: number): LngLat[] {
  if (points.length <= 2) return points;
  const k = 111_320;
  const cos = Math.cos((points[0][1] * Math.PI) / 180);
  const xy = points.map(([lng, lat]) => [lng * k * cos, lat * k] as const);
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = xy[a];
    const dx = xy[b][0] - ax;
    const dy = xy[b][1] - ay;
    const len = dx * dx + dy * dy;
    let far = -1;
    let max = toleranceM * toleranceM;
    for (let i = a + 1; i < b; i++) {
      const t = len ? Math.max(0, Math.min(1, ((xy[i][0] - ax) * dx + (xy[i][1] - ay) * dy) / len)) : 0;
      const ex = xy[i][0] - ax - t * dx;
      const ey = xy[i][1] - ay - t * dy;
      const d = ex * ex + ey * ey;
      if (d > max) {
        max = d;
        far = i;
      }
    }
    if (far < 0) continue;
    keep[far] = 1;
    stack.push([a, far], [far, b]);
  }
  return points.filter((_, i) => keep[i]);
}
