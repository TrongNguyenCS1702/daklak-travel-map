import { CATEGORIES, CLUSTERS, CULTURE_SECTION_IDS, SLOTS, TIERS, type Place } from './types';

/** Vùng cao nguyên Đắk Lắk (không gồm vùng biển Phú Yên cũ). */
export const HIGHLAND_BOX = { minLng: 107.4, maxLng: 109.0, minLat: 12.0, maxLat: 13.6 };

const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const isHttps = (v: unknown) => isStr(v) && v.startsWith('https://');
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function validatePlaces(
  data: unknown,
): { ok: true; places: Place[] } | { ok: false; errors: string[] } {
  if (!Array.isArray(data)) return { ok: false, errors: ['dữ liệu phải là mảng'] };
  const errors: string[] = [];
  const seen = new Set<string>();

  data.forEach((raw, i) => {
    const p = raw as Record<string, unknown>;
    const id = isStr(p?.id) ? p.id : `#${i}`;
    const err = (m: string) => errors.push(`${id}: ${m}`);
    if (!p || typeof p !== 'object') return err('không phải object');
    if (!isStr(p.id)) err('thiếu id');
    else if (seen.has(p.id)) err(`trùng id ${p.id}`);
    else seen.add(p.id);
    if (!isStr(p.name)) err('thiếu name');
    if (!CATEGORIES.includes(p.category as never)) err('category sai');
    if (!TIERS.includes(p.tier as never)) err('tier sai');
    if (!CLUSTERS.includes(p.cluster as never)) err('cluster sai');
    const ll = p.lngLat;
    if (!Array.isArray(ll) || ll.length !== 2 || ll.some((n) => typeof n !== 'number')) err('lngLat sai');
    else {
      const [lng, lat] = ll as number[];
      const b = HIGHLAND_BOX;
      if (lng < b.minLng || lng > b.maxLng || lat < b.minLat || lat > b.maxLat) err('toạ độ ngoài vùng cao nguyên');
    }
    if (typeof p.durationMin !== 'number' || !(p.durationMin > 0)) err('durationMin phải > 0');
    if (!(SLOTS as string[]).concat('bat-ky').includes(p.bestSlot as string)) err('bestSlot sai');
    if (!isStr(p.why)) err('thiếu why');
    if (!Array.isArray(p.tips) || p.tips.some((t) => !isStr(t))) err('tips sai');
    if (!Array.isArray(p.photos)) err('photos phải là mảng');
    else
      (p.photos as Record<string, unknown>[]).forEach((ph, j) => {
        for (const k of ['src', 'credit', 'license', 'sourceUrl'])
          if (!isStr(ph?.[k])) err(`photos[${j}] thiếu ${k}`);
        if (isStr(ph?.sourceUrl) && !isHttps(ph.sourceUrl)) err(`photos[${j}] sourceUrl phải là https`);
        if (ph?.alt !== undefined && !isStr(ph.alt)) err(`photos[${j}] alt sai`);
      });
    if (!Array.isArray(p.sources) || p.sources.length === 0 || p.sources.some((s) => !isStr(s))) err('thiếu sources');
    else if (!p.sources.every(isHttps)) err('sources phải là URL https');
    if (!isStr(p.verifiedAt) || !DATE_RE.test(p.verifiedAt)) err('verifiedAt phải là YYYY-MM-DD');
    for (const k of ['januaryNote', 'ticket', 'hours', 'address', 'phone'])
      if (p[k] !== undefined && !isStr(p[k])) err(`${k} sai`);
    if (p.cultureSection !== undefined && !CULTURE_SECTION_IDS.includes(p.cultureSection as never))
      err('cultureSection sai');
    if (p.unlockAt3Days !== undefined && typeof p.unlockAt3Days !== 'boolean') err('unlockAt3Days sai');
    for (const k of ['unverified', 'hidden']) if (p[k] !== undefined && p[k] !== true) err(`${k} sai`);
    if (p.coordPrecision !== undefined && p.coordPrecision !== 'duong' && p.coordPrecision !== 'xa')
      err('coordPrecision sai');
  });

  return errors.length ? { ok: false, errors } : { ok: true, places: data as Place[] };
}
