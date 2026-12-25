// Chạy: npm run build:matrix  (node --experimental-strip-types)
import { readFileSync, writeFileSync } from 'node:fs';
import { packMatrix } from '../src/lib/driveMatrixPack.ts';
import { ROUTE_POINTS } from './route-points.ts';

// Sao chép từ src/data/types.ts (BMT_ORIGIN) vì script chạy bằng Node thuần, không qua Vite.
const BMT = { id: 'bmt', lngLat: [108.0381, 12.6676] as [number, number] };

interface P { id: string; lngLat: [number, number] }
const places: P[] = JSON.parse(readFileSync('src/data/places.json', 'utf8'));
const nodes: P[] = [BMT, ...places.map((p) => ({ id: p.id, lngLat: ROUTE_POINTS[p.id]?.lngLat ?? p.lngLat }))];
const CHUNK = 50; // 2 chunk = 100 toạ độ mỗi request
const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** OSRM tính đường thông thoáng; thực tế đường tỉnh, đèo dốc chậm hơn chừng này. */
const SLOW_ROAD_FACTOR = 1.2;

async function table(srcs: P[], dsts: P[]): Promise<number[][]> {
  const all = [...srcs, ...dsts];
  const coords = all.map((p) => `${p.lngLat[0]},${p.lngLat[1]}`).join(';');
  const s = srcs.map((_, i) => i).join(';');
  const d = dsts.map((_, i) => srcs.length + i).join(';');
  const url = `https://router.project-osrm.org/table/v1/driving/${coords}?annotations=duration&sources=${s}&destinations=${d}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`OSRM ${res.status}`);
  const json = (await res.json()) as { code: string; durations: (number | null)[][] };
  if (json.code !== 'Ok') throw new Error(`OSRM code ${json.code}`);
  return json.durations as number[][];
}

const minutes: Record<string, number> = {};
for (let i = 0; i < nodes.length; i += CHUNK) {
  for (let j = i; j < nodes.length; j += CHUNK) {
    const A = nodes.slice(i, i + CHUNK);
    const B = nodes.slice(j, j + CHUNK);
    const dur = await table(A, B);
    A.forEach((a, ai) =>
      B.forEach((b, bi) => {
        if (a.id === b.id) return;
        const sec = dur[ai][bi];
        if (sec == null) return;
        const k = key(a.id, b.id);
        const m = Math.ceil((sec * SLOW_ROAD_FACTOR) / 60 / 5) * 5;
        minutes[k] = minutes[k] === undefined ? m : Math.max(minutes[k], m);
      }),
    );
    await new Promise((r) => setTimeout(r, 1000));
  }
}

// Đoạn đi thuyền cộng sau cùng. Hai nơi cùng ở bên kia hồ thì đi bộ qua lại.
for (const k of Object.keys(minutes)) {
  const [a, b] = k.split('|').map((id) => ROUTE_POINTS[id]?.boatMin ?? 0);
  if (a && b) minutes[k] = 5;
  else minutes[k] += a + b;
}

writeFileSync('src/data/driveMatrix.json', JSON.stringify({ generatedAt: new Date().toISOString(), ...packMatrix(minutes) }) + '\n');
console.log(`Wrote ${Object.keys(minutes).length} pairs`);
for (const id of ['ho-lak', 'dray-nur', 'yok-don-voi']) {
  console.log(`BMT -> ${id}: ${minutes[key('bmt', id)] ?? 'n/a'} min`);
}
