// Chạy: npm run build:routes  (node --experimental-strip-types). Chạy lại được: cặp đã có thì bỏ qua.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { BMT_ORIGIN } from '../src/data/types.ts';
import { simplify } from '../src/map/polyline.ts';
import { packRoutes, routeLookup } from '../src/map/routePack.ts';
import { ROUTE_POINTS } from './route-points.ts';

type LngLat = [number, number];
interface P { id: string; lngLat: LngLat; cluster: string; hidden?: true; coordPrecision?: string }

const BMT: P = { id: BMT_ORIGIN.id, lngLat: BMT_ORIGIN.lngLat, cluster: 'trung-tam' };
const OUT = 'src/data/routeLines.json';

/** Cụm kề nhau: những cặp một ngày đi chơi có thể nối liền. */
const NEIGHBOURS: [string, string][] = [
  ['trung-tam', 'ven-bmt'],
  ['trung-tam', 'nam-serepok'],
  ['trung-tam', 'tay-bac-buon-don'],
  ['trung-tam', 'ho-lak'],
  ['trung-tam', 'xa'],
  ['ven-bmt', 'nam-serepok'],
  ['ven-bmt', 'tay-bac-buon-don'],
  ['ven-bmt', 'ho-lak'],
  ['nam-serepok', 'ho-lak'],
  ['nam-serepok', 'tay-bac-buon-don'],
  ['ho-lak', 'xa'],
];
const near = (a: string, b: string) => a === b || NEIGHBOURS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

const places: P[] = JSON.parse(readFileSync('src/data/places.json', 'utf8'));
// Toạ độ chỉ đúng tới xã thì không vẽ đường thật tới đó; điểm ẩn không hiện nên không cần.
const nodes = [BMT, ...places.filter((p) => !p.hidden && p.coordPrecision !== 'xa')].sort((a, b) => (a.id < b.id ? -1 : 1));
const pairs = nodes.flatMap((a, i) =>
  nodes.slice(i + 1).filter((b) => a.id === 'bmt' || b.id === 'bmt' || near(a.cluster, b.cluster)).map((b) => [a, b] as const),
);

/** Đường cũ chỉ dùng lại khi hai đầu vẫn ở chỗ cũ (đường nào cũng bắt đầu và kết thúc đúng ở toạ độ điểm). */
const at = (p: LngLat, q: LngLat) => Math.abs(p[0] - q[0]) < 2e-5 && Math.abs(p[1] - q[1]) < 2e-5;

// Đọc lại những đường đã có; cặp app không còn vẽ (điểm bị xoá, ẩn, đổi cụm) thì bỏ luôn ở đây.
const lines: Record<string, LngLat[]> = {};
if (existsSync(OUT)) {
  const road = routeLookup(JSON.parse(readFileSync(OUT, 'utf8')));
  for (const [a, b] of pairs) {
    const line = road(a.id, b.id);
    if (line && at(line[0], a.lngLat) && at(line[line.length - 1], b.lngLat)) lines[`${a.id}|${b.id}`] = line;
  }
}
const save = () =>
  writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString().slice(0, 10), ...packRoutes(lines) }) + '\n');
const todo = pairs.filter(([a, b]) => !lines[`${a.id}|${b.id}`]);
console.log(`${pairs.length} cặp, còn ${todo.length}`);

let failed = 0;
for (const [n, [a, b]] of todo.entries()) {
  const via = (p: P) => (ROUTE_POINTS[p.id]?.lngLat ?? p.lngLat).join(',');
  const url = `https://router.project-osrm.org/route/v1/driving/${via(a)};${via(b)}?overview=full&geometries=geojson`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`OSRM ${res.status}`);
    const json = (await res.json()) as { code: string; routes: { distance: number; geometry: { coordinates: LngLat[] } }[] };
    if (json.code !== 'Ok') throw new Error(`OSRM code ${json.code}`);
    const route = json.routes[0];
    // Đường càng dài càng rút mạnh: 12 m trong phố, tối đa 35 m trên đường tỉnh (dưới 2 px ở mức zoom 13).
    const tolerance = Math.min(35, Math.max(12, route.distance / 1500));
    // Nối hai đầu vào đúng toạ độ điểm, vì OSRM bắt về mép đường gần nhất.
    lines[`${a.id}|${b.id}`] = [a.lngLat, ...simplify(route.geometry.coordinates, tolerance), b.lngLat];
  } catch (e) {
    failed++;
    console.log(`lỗi ${a.id}|${b.id}: ${(e as Error).message}`);
  }
  if (n % 100 === 99) {
    save();
    console.log(`${n + 1}/${todo.length}`);
  }
  await new Promise((r) => setTimeout(r, 1000));
}
save();
console.log(`Xong: ${Object.keys(lines).length} đường, ${failed} lỗi`);
