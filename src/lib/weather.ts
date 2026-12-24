/** Dự báo Open-Meteo cho Buôn Ma Thuột. Chỉ gửi toạ độ, ngày, tên trường và múi giờ. */
import { BMT_ORIGIN } from '../data/types';
import type { Plan } from './itinerary';
import { addDays, parseDate, toISO, tripDays } from './tripDate';

export const WEATHER_KEY = 'dl-weather-v1';
/** Open-Meteo dự báo 16 ngày tính cả hôm nay. */
const LAST_OFFSET = 15;
const CACHE_MS = 3 * 3600_000;
const TIMEOUT_MS = 8000;

export interface ForecastDay { date: string; code: number; max: number; min: number; rain: number | null }

export type ForecastWindow =
  | { kind: 'none' | 'past' }
  /** `from`: ngày mở dự báo cho ngày đi, lúc 00:00 UTC tức 7 giờ sáng ở Việt Nam. */
  | { kind: 'later'; from: Date }
  | { kind: 'forecast'; start: string; end: string };

/** Ngày lịch tại một độ lệch giờ so với UTC, không phụ thuộc múi giờ của máy. */
const dateAt = (now: Date, offsetHours: number): Date =>
  parseDate(new Date(now.getTime() + offsetHours * 3600_000).toISOString().slice(0, 10))!;

export function forecastWindow(plan: Plan, now = new Date()): ForecastWindow {
  const start = parseDate(plan.startDate);
  if (!start) return { kind: 'none' };
  const today = dateAt(now, 7); // lịch Việt Nam
  // Open-Meteo tính tầm dự báo theo ngày UTC dù xin múi giờ nào; xin quá một ngày là bị 400.
  const last = addDays(dateAt(now, 0), LAST_OFFSET);
  const days = tripDays(plan).map((d) => addDays(start, d - 1)).filter((d) => d >= today);
  if (!days.length) return { kind: 'past' };
  const near = days.filter((d) => d <= last);
  if (!near.length) return { kind: 'later', from: addDays(days[0], -LAST_OFFSET) };
  return { kind: 'forecast', start: toISO(near[0]), end: toISO(near[near.length - 1]) };
}

export function forecastUrl(start: string, end: string): string {
  const [lng, lat] = BMT_ORIGIN.lngLat;
  const query = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'Asia/Ho_Chi_Minh',
    start_date: start,
    end_date: end,
  });
  return `https://api.open-meteo.com/v1/forecast?${query}`;
}

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Một ngày sạch từ dữ liệu không tin cậy, hoặc null. */
function toDay(date: unknown, code: unknown, max: unknown, min: unknown, rain: unknown): ForecastDay | null {
  if (typeof date !== 'string' || !parseDate(date) || !isNumber(code) || !isNumber(max) || !isNumber(min)) return null;
  return { date, code, max, min, rain: isNumber(rain) ? rain : null };
}

function readCache(start: string, end: string): ForecastDay[] | null {
  try {
    const c = JSON.parse(window.localStorage.getItem(WEATHER_KEY) ?? 'null');
    const age = Date.now() - c?.at;
    if (c?.v !== 1 || c.start !== start || c.end !== end || !(age >= 0 && age < CACHE_MS)) return null;
    const days = list(c.days).map((d) => {
      const o = (d ?? {}) as Record<string, unknown>;
      return toDay(o.date, o.code, o.max, o.min, o.rain);
    });
    return days.length && days.every((d) => d !== null) ? (days as ForecastDay[]) : null;
  } catch {
    return null;
  }
}

export async function loadForecast(
  start: string,
  end: string,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<ForecastDay[]> {
  const cached = readCache(start, end);
  if (cached) return cached;

  const stop = new AbortController();
  const abort = () => stop.abort();
  signal.addEventListener('abort', abort);
  const timer = setTimeout(abort, TIMEOUT_MS);
  try {
    const res = await fetcher(forecastUrl(start, end), { signal: stop.signal });
    if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
    const daily = (await res.json())?.daily ?? {};
    const days = list(daily.time)
      .map((date, i) =>
        toDay(
          date,
          list(daily.weather_code)[i],
          list(daily.temperature_2m_max)[i],
          list(daily.temperature_2m_min)[i],
          list(daily.precipitation_probability_max)[i],
        ),
      )
      .filter((d): d is ForecastDay => d !== null);
    if (!days.length) throw new Error('Open-Meteo: không có ngày nào');
    try {
      window.localStorage.setItem(WEATHER_KEY, JSON.stringify({ v: 1, start, end, at: Date.now(), days }));
    } catch {
      /* không lưu được thì lần sau gọi lại */
    }
    return days;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
}

const PHRASES: [number[], string][] = [
  [[0], 'Trời quang'],
  [[1], 'Ít mây'],
  [[2], 'Có mây'],
  [[3], 'Nhiều mây'],
  [[45, 48], 'Sương mù'],
  [[51, 53, 55, 56, 57], 'Mưa phùn'],
  [[61], 'Mưa nhỏ'],
  [[63], 'Mưa vừa'],
  [[65], 'Mưa to'],
  [[66, 67], 'Mưa lạnh'],
  [[71, 73, 75, 77, 85, 86], 'Có tuyết'],
  [[80], 'Mưa rào nhẹ'],
  [[81], 'Mưa rào'],
  [[82], 'Mưa rào to'],
  [[95], 'Có dông'],
  [[96, 99], 'Dông kèm mưa đá'],
];

export const weatherPhrase = (code: number): string => PHRASES.find(([codes]) => codes.includes(code))?.[1] ?? 'Chưa rõ';
