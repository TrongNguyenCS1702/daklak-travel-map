import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import serviceWorker from './sw-plugin.ts';

const HTML = '<script type="module" crossorigin src="./assets/index-a.js"></script>';
let dir = '';
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** Chạy plugin trên một thư mục build giả, trả về sw.js nó ghi ra. */
function build(off: boolean) {
  dir = mkdtempSync(path.join(tmpdir(), 'sw-plugin-'));
  const out = path.join(dir, 'dist');
  const files = {
    'index.html': HTML,
    'favicon.svg': '<svg/>',
    'og.jpg': 'x',
    'assets/index-a.js': 'a',
    'assets/maplibre-gl-b.js': 'b',
    'photos/a.webp': 'c',
    'photos/small/a-480.webp': 'd',
    'photos/small/a-960.webp': 'e',
  };
  for (const [file, body] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
    writeFileSync(path.join(out, file), body);
  }
  const switchFile = path.join(dir, 'switch.json');
  writeFileSync(switchFile, JSON.stringify({ off }));
  vi.spyOn(console, 'log').mockImplementation(() => {});
  const plugin = serviceWorker({ switchFile }) as any;
  plugin.configResolved({ root: process.cwd(), build: { outDir: out } });
  plugin.closeBundle.call({ error: (m: string) => { throw new Error(m); } });
  return readFileSync(path.join(out, 'sw.js'), 'utf8');
}

describe('service worker build step', () => {
  it('writes the worker with the list, entry and build name', () => {
    const sw = build(false);
    const config = JSON.parse(/^self\.__CONFIG = (.*);$/m.exec(sw)![1]);
    expect(config.files).toEqual(['./', 'assets/index-a.js', 'favicon.svg', 'photos/small/a-480.webp']);
    expect(config.entry).toBe('assets/index-a.js');
    expect(config.build).toMatch(/^[0-9a-f]{12}$/);
    expect(sw).toContain(readFileSync('src/offline/sw.js', 'utf8'));
  });

  it('writes the self-removing worker when the switch is off', () => {
    expect(build(true)).toBe(readFileSync('src/offline/sw-off.js', 'utf8'));
  });

  // Không đòi off === false: CI chạy test trước khi deploy, đòi thế thì không bao giờ tắt được.
  it('has a switch file that says on or off', () => {
    expect(JSON.parse(readFileSync('src/offline/switch.json', 'utf8'))).toEqual({ off: expect.any(Boolean) });
  });
});
