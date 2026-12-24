// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyPlan, type Plan } from './itinerary';
import { forecastUrl, forecastWindow, loadForecast, WEATHER_KEY, weatherPhrase } from './weather';

/** 12:00 ngày 25/12/2026 giờ Việt Nam. */
const NOW = new Date('2026-12-25T05:00:00Z');
const plan = (startDate?: string): Plan => ({ ...emptyPlan(2.5), startDate });
const body = {
  daily: {
    time: ['2027-01-02', '2027-01-03'],
    weather_code: [0, 61],
    temperature_2m_max: [27.4, 25.6],
    temperature_2m_min: [18.2, 17.8],
    precipitation_probability_max: [5, null],
  },
};
const ok = (data: unknown = body) => vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(data)));

beforeEach(() => localStorage.clear());
afterEach(() => vi.useRealTimers());

describe('forecastWindow', () => {
  it('needs a date', () => expect(forecastWindow(plan(), NOW)).toEqual({ kind: 'none' }));

  it('says when the forecast starts for a trip further than 16 days', () => {
    const w = forecastWindow(plan('2027-01-16'), NOW);
    expect(w).toMatchObject({ kind: 'later' });
    // 16 ngày dự báo tính cả hôm nay: xa nhất là hôm nay + 15.
    expect(w.kind === 'later' && w.from.getDate()).toBe(1);
  });

  it('asks only for trip days inside the window', () => {
    expect(forecastWindow(plan('2027-01-02'), NOW)).toEqual({ kind: 'forecast', start: '2027-01-02', end: '2027-01-04' });
    expect(forecastWindow(plan('2027-01-09'), NOW)).toEqual({ kind: 'forecast', start: '2027-01-09', end: '2027-01-09' });
    expect(forecastWindow(plan('2027-01-10'), NOW).kind).toBe('later');
    expect(forecastWindow(plan('2026-12-24'), NOW)).toEqual({ kind: 'forecast', start: '2026-12-25', end: '2026-12-26' });
  });

  it('counts the far end by the UTC date, as Open-Meteo does', () => {
    // 01:00 ngày 25/12 ở Việt Nam, còn là 24/12 theo UTC: máy chủ chỉ nhận tới 8/1.
    const night = new Date('2026-12-24T18:00:00Z');
    expect(forecastWindow(plan('2027-01-08'), night)).toEqual({ kind: 'forecast', start: '2027-01-08', end: '2027-01-08' });
    expect(forecastWindow(plan('2027-01-09'), night).kind).toBe('later');
    // Ngày đã qua thì vẫn tính theo lịch Việt Nam.
    expect(forecastWindow(plan('2026-12-24'), night)).toMatchObject({ start: '2026-12-25' });
  });

  it('names the day the UTC limit opens, at night too', () => {
    const w = forecastWindow(plan('2027-01-09'), new Date('2026-12-24T18:00:00Z'));
    // Mở lúc 00:00 UTC ngày 25/12, tức 7 giờ sáng ở Việt Nam.
    expect(w.kind === 'later' && [w.from.getDate(), w.from.getMonth()]).toEqual([25, 11]);
  });

  it('knows when the trip is over', () => expect(forecastWindow(plan('2026-12-01'), NOW).kind).toBe('past'));
});

describe('forecastUrl', () => {
  it('sends only place, dates, fields and time zone', () => {
    const url = new URL(forecastUrl('2027-01-02', '2027-01-04'));
    expect(url.origin + url.pathname).toBe('https://api.open-meteo.com/v1/forecast');
    expect([...url.searchParams.keys()].sort()).toEqual(['daily', 'end_date', 'latitude', 'longitude', 'start_date', 'timezone']);
    expect(url.searchParams.get('timezone')).toBe('Asia/Ho_Chi_Minh');
  });
});

describe('loadForecast', () => {
  const load = (fetcher: ReturnType<typeof ok>, signal = new AbortController().signal) =>
    loadForecast('2027-01-02', '2027-01-03', signal, fetcher as unknown as typeof fetch);

  it('reads the days and caches them for 3 hours', async () => {
    vi.useFakeTimers({ now: NOW });
    const fetcher = ok();
    const days = await load(fetcher);
    expect(days).toEqual([
      { date: '2027-01-02', code: 0, max: 27.4, min: 18.2, rain: 5 },
      { date: '2027-01-03', code: 61, max: 25.6, min: 17.8, rain: null },
    ]);
    vi.setSystemTime(new Date(NOW.getTime() + 2.9 * 3600_000));
    expect(await load(fetcher)).toEqual(days);
    expect(fetcher).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date(NOW.getTime() + 3.1 * 3600_000));
    await load(fetcher);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('ignores a broken cache', async () => {
    for (const bad of ['{', '{"v":1,"days":"x"}', JSON.stringify({ v: 1, start: '2027-01-02', end: '2027-01-03', at: Date.now(), days: [{ date: 1 }] })]) {
      localStorage.setItem(WEATHER_KEY, bad);
      const fetcher = ok();
      expect(await load(fetcher)).toHaveLength(2);
      expect(fetcher).toHaveBeenCalledTimes(1);
    }
  });

  it('fails on a bad answer', async () => {
    await expect(load(vi.fn(async () => new Response('', { status: 500 })))).rejects.toThrow();
    await expect(load(ok({ daily: {} }))).rejects.toThrow();
  });

  it('gives up after 8 seconds', async () => {
    vi.useFakeTimers({ now: NOW });
    const hang = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_, reject) => init!.signal!.addEventListener('abort', () => reject(new Error('aborted')))),
    );
    const result = expect(load(hang)).rejects.toThrow('aborted');
    await vi.advanceTimersByTimeAsync(8000);
    await result;
  });

  it('stops when the caller aborts', async () => {
    const caller = new AbortController();
    let seen: AbortSignal | undefined;
    const hang = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_, reject) => {
          seen = init!.signal!;
          seen.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const result = expect(load(hang, caller.signal)).rejects.toThrow();
    caller.abort();
    await result;
    expect(seen!.aborted).toBe(true);
  });
});

it('turns weather codes into short Vietnamese', () => {
  expect(weatherPhrase(0)).toBe('Trời quang');
  expect(weatherPhrase(63)).toBe('Mưa vừa');
  expect(weatherPhrase(95)).toBe('Có dông');
  expect(weatherPhrase(1234)).toBe('Chưa rõ');
});
