/** "~45 phút", "~1,5 giờ", "nửa buổi", "cả ngày". */
export function durationLabel(min: number): string {
  if (min >= 360) return 'cả ngày';
  if (min >= 180) return 'nửa buổi';
  if (min < 60) return `~${min} phút`;
  const h = Math.round((min / 60) * 2) / 2;
  return `~${String(h).replace('.', ',')} giờ`;
}

/** 200 -> "3 giờ 20", 45 -> "45 phút". */
export function fmtMinutes(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} phút`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} giờ ${r}` : `${h} giờ`;
}
