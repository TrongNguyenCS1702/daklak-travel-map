import { describe, expect, it } from 'vitest';
import { PLACES } from '../data/places';
import { homeCamera, homePoints, viewInsets, type Camera, type Insets, type Size } from './homeCamera';

const points = homePoints(PLACES);
const MOBILE = { width: 390, height: 782 };
const DESKTOP = { width: 1040, height: 838 };
const insets: Insets = { top: 112, bottom: 76, left: 28, right: 28 };

/** Web Mercator nhìn thẳng xuống, viết độc lập với module để kiểm chéo. */
function onScreen([lng, lat]: [number, number], cam: Camera, size: Size) {
  const world = 512 * 2 ** cam.zoom;
  const x = (l: number) => ((l + 180) / 360) * world;
  const y = (l: number) => (0.5 - Math.log(Math.tan(Math.PI / 4 + (l * Math.PI) / 360)) / (2 * Math.PI)) * world;
  return { x: size.width / 2 + x(lng) - x(cam.center[0]), y: size.height / 2 + y(lat) - y(cam.center[1]) };
}

describe('home camera', () => {
  it('takes the goi-y places around BMT, including hồ Lắk and Buôn Đôn', () => {
    for (const id of ['ho-lak', 'cau-treo-buon-don']) {
      expect(points).toContainEqual(PLACES.find((p) => p.id === id)!.lngLat);
    }
    expect(points).not.toContainEqual(PLACES.find((p) => p.id === 'ma-thien')!.lngLat);
  });

  it.each([
    ['390x844', MOBILE],
    ['1440x900', DESKTOP],
  ])('looks straight down and fits every point between the bars at %s', (_, size) => {
    const cam = homeCamera(points, size, insets);
    expect(cam.pitch).toBe(0);
    const xy = points.map((p) => onScreen(p, cam, size));
    const xs = xy.map((p) => p.x);
    const ys = xy.map((p) => p.y);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(insets.left - 0.5);
    expect(Math.max(...xs)).toBeLessThanOrEqual(size.width - insets.right + 0.5);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(insets.top - 0.5);
    expect(Math.max(...ys)).toBeLessThanOrEqual(size.height - insets.bottom + 0.5);
    // ôm sát: ít nhất một chiều kín khung
    const fillX = (Math.max(...xs) - Math.min(...xs)) / (size.width - insets.left - insets.right);
    const fillY = (Math.max(...ys) - Math.min(...ys)) / (size.height - insets.top - insets.bottom);
    expect(Math.max(fillX, fillY)).toBeCloseTo(1, 3);
  });

  it('gives a finite camera when the bars leave no room', () => {
    const cam = homeCamera(points, { width: 40, height: 150 }, insets);
    expect(Number.isFinite(cam.zoom)).toBe(true);
    expect(cam.center.every(Number.isFinite)).toBe(true);
  });

  it('stays usable with one point or none', () => {
    expect(homeCamera([[108, 12.6]], MOBILE, insets).zoom).toBe(14);
    expect(homeCamera([], MOBILE, insets).zoom).toBe(9);
  });
});

describe('insets around the covered area', () => {
  it('leaves room for the search box and the sheet on a phone', () => {
    expect(viewInsets(false, { top: 0, bottom: 348 })).toEqual({ top: 112, bottom: 372, left: 40, right: 40 });
  });
  it('does not count the floating search box twice', () => {
    expect(viewInsets(false, { top: 62, bottom: 348 }).top).toBe(112);
  });
  it('gives the plan the whole strip above its tall sheet, clear of the buttons', () => {
    expect(viewInsets(false, { top: 0, bottom: 568 }, true)).toEqual({ top: 48, bottom: 576, left: 36, right: 68 });
  });
  it('keeps even margins and wider sides for names on a desktop', () => {
    expect(viewInsets(true, { top: 0, bottom: 0 })).toEqual({ top: 64, bottom: 64, left: 120, right: 120 });
  });
});
