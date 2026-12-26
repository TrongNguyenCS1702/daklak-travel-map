/** "~45 phút", "~1 giờ 30", "nửa buổi", "cả ngày". */
export function durationLabel(min: number): string {
  if (min >= 360) return 'cả ngày';
  if (min >= 180) return 'nửa buổi';
  return `~${fmtMinutes(min)}`;
}

/** 200 -> "3 giờ 20", 45 -> "45 phút". */
export function fmtMinutes(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} phút`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} giờ ${r}` : `${h} giờ`;
}
