// Lần mở đầu chỉ tải những gì `main.tsx` import tĩnh (trực tiếp hay gián tiếp). Phần nặng mà chưa cần
// ngay phải đi qua `import()`: thêm một dòng import tĩnh nhầm chỗ là cả khối đó quay lại gói đầu.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const EXTENSIONS = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];

/** File trong src mà `entry` kéo theo bằng import tĩnh; `import type` và `import()` không tính. */
function staticGraph(entry: string): string[] {
  const seen = new Set<string>();
  const walk = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    if (!/\.tsx?$/.test(file)) return;
    const code = readFileSync(file, 'utf8');
    for (const m of code.matchAll(/^(?:import|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s+)?'(\.[^']+)'/gm)) {
      const base = path.posix.join(path.posix.dirname(file), m[1].split('?')[0]);
      const found = EXTENSIONS.map((e) => base + e).find((f) => existsSync(f) && /\.\w+$/.test(f));
      if (!found) throw new Error(`${file}: không thấy ${m[1]}`);
      walk(found);
    }
  };
  walk(entry);
  return [...seen].sort();
}

describe('what the first visit downloads', () => {
  const first = staticGraph('src/main.tsx');

  it('reaches the screen that opens first', () => {
    expect(first).toEqual(expect.arrayContaining(['src/App.tsx', 'src/ui/explore/PlaceDetail.tsx', 'src/data/places.json']));
  });

  it.each([
    'src/content/guide.ts',
    'src/content/guide.json',
    'src/content/culture.ts',
    'src/data/placeDetails.json',
    'src/data/videos.json',
    'src/data/allPhotos.ts',
    'src/data/routeLines.json',
    'src/lib/budget.ts',
    'src/lib/prep.ts',
    'src/ui/guide/GuideView.tsx',
    'src/ui/plan/PlanView.tsx',
    'src/ui/prep/Weather.tsx',
  ])('leaves %s for later', (file) => {
    expect(first).not.toContain(file);
  });
});
