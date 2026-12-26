import { CATEGORIES, CLUSTERS, CULTURE_SECTION_IDS, GOOD_FOR, MEALS, SLOTS, TIERS, type Place } from './types';

/** Vùng cao nguyên Đắk Lắk (không gồm vùng biển Phú Yên cũ). */
export const HIGHLAND_BOX = { minLng: 107.4, maxLng: 109.0, minLat: 12.0, maxLat: 13.6 };

const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const isHttps = (v: unknown) => isStr(v) && v.startsWith('https://');
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const isShort = (v: unknown, max: number) => isStr(v) && v.length <= max;
const isList = (v: unknown, max: number, ok: (x: unknown) => boolean) => Array.isArray(v) && v.length <= max && v.every(ok);
const isTime = (v: unknown) => typeof v === 'string' && TIME_RE.test(v);
const isPrice = (v: unknown) => Number.isInteger(v) && (v as number) >= 0;

const isLngLat = (v: unknown): v is [number, number] =>
  Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number');
function inHighland([lng, lat]: [number, number]): boolean {
  const b = HIGHLAND_BOX;
  return lng >= b.minLng && lng <= b.maxLng && lat >= b.minLat && lat <= b.maxLat;
}

function isBoard(v: unknown): boolean {
  const o = v as Record<string, unknown> | null;
  return !!o && typeof o === 'object' && isLngLat(o.lngLat) && inHighland(o.lngLat) && isShort(o.label, 100);
}

function isOpenSpan(v: unknown): boolean {
  const o = v as Record<string, unknown> | null;
  if (!o || typeof o !== 'object' || !isTime(o.from) || !isTime(o.to)) return false;
  const isDay = (d: unknown) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6;
  return o.days === undefined || (isList(o.days, 7, isDay) && (o.days as unknown[]).length > 0);
}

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
    if (!isLngLat(p.lngLat)) err('lngLat sai');
    else if (!inHighland(p.lngLat)) err('toạ độ ngoài vùng cao nguyên');
    if (p.board !== undefined && !isBoard(p.board)) err('board sai');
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
        if (ph?.illustrative !== undefined && ph.illustrative !== true) err(`photos[${j}] illustrative sai`);
      });
    // Không ghi ở đây thì nằm ở placeDetails.json (placeDetails.test.ts đòi đủ cho mọi điểm).
    if (p.sources !== undefined) {
      if (!Array.isArray(p.sources) || p.sources.length === 0 || p.sources.some((s) => !isStr(s))) err('thiếu sources');
      else if (!p.sources.every(isHttps)) err('sources phải là URL https');
    }
    if (!isStr(p.verifiedAt) || !DATE_RE.test(p.verifiedAt)) err('verifiedAt phải là YYYY-MM-DD');
    for (const k of ['januaryNote', 'ticket', 'hours', 'address', 'phone'])
      if (p[k] !== undefined && !isStr(p[k])) err(`${k} sai`);
    if (p.cultureSection !== undefined && !CULTURE_SECTION_IDS.includes(p.cultureSection as never))
      err('cultureSection sai');
    if (p.checkin !== undefined && p.checkin !== true) err('checkin sai');
    if (p.unlockAt3Days !== undefined && typeof p.unlockAt3Days !== 'boolean') err('unlockAt3Days sai');
    for (const k of ['unverified', 'hidden']) if (p[k] !== undefined && p[k] !== true) err(`${k} sai`);
    if (p.coordPrecision !== undefined && p.coordPrecision !== 'duong' && p.coordPrecision !== 'xa')
      err('coordPrecision sai');
    if (p.open !== undefined && !(isList(p.open, 21, isOpenSpan) && (p.open as unknown[]).length > 0)) err('open sai');
    if (p.highlights !== undefined && !isList(p.highlights, 10, (x) => isShort(x, 200))) err('highlights sai');
    if (p.dishes !== undefined && !isList(p.dishes, 20, (x) => isShort(x, 100))) err('dishes sai');
    if (p.goodFor !== undefined && !isList(p.goodFor, GOOD_FOR.length, (x) => GOOD_FOR.includes(x as never)))
      err('goodFor sai');
    if (p.meals !== undefined && !isList(p.meals, MEALS.length, (x) => MEALS.includes(x as never))) err('meals sai');
    for (const k of ['priceFrom', 'priceTo']) if (p[k] !== undefined && !isPrice(p[k])) err(`${k} sai`);
    if ((p.priceFrom as number) > (p.priceTo as number)) err('priceFrom lớn hơn priceTo');
    if (p.priceNote !== undefined && !isShort(p.priceNote, 200)) err('priceNote sai');
    if (p.singleSource !== undefined && p.singleSource !== true) err('singleSource sai');
  });

  return errors.length ? { ok: false, errors } : { ok: true, places: data as Place[] };
}
