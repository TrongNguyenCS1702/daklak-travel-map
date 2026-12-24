/** Ảnh nhỏ do `npm run build:photos` tạo; bề rộng thật của từng cỡ ghi trong photoSizes.json. */
import sizes from '../data/photoSizes.json';

const SIZES: Record<string, number[]> = sizes;

export function photoSrcSet(src: string): string | undefined {
  const widths = SIZES[src];
  if (!widths) return undefined;
  const base = src.replace(/^photos\//, 'photos/small/').replace(/\.webp$/, '');
  return `${base}-480.webp ${widths[0]}w, ${base}-960.webp ${widths[1]}w`;
}
