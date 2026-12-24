/** Dự báo khi ngày đi trong tầm 16 ngày; ngoài tầm thì khí hậu tháng 1 từ Cẩm nang. */
import { useEffect, useRef, useState } from 'react';
import { GUIDE } from '../../content/guide';
import type { Plan } from '../../lib/itinerary';
import { dayDate, dayLabel, shortDate, toISO, tripDays } from '../../lib/tripDate';
import { forecastWindow, loadForecast, weatherPhrase, type ForecastDay } from '../../lib/weather';
import Icon from '../Icon';

const CLIMATE = GUIDE.find((s) => s.id === 'thoi-tiet')!;
const TEMPERATURE = CLIMATE.blocks
  .flatMap((b) => ('items' in b ? b.items : []))
  .find((i) => i.label === 'Nhiệt độ')?.detail;

type Result = { days: ForecastDay[] } | 'loading' | 'error';

function useForecast(start: string, end: string) {
  const [result, setResult] = useState<Result>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!start) return;
    const stop = new AbortController();
    setResult('loading');
    loadForecast(start, end, stop.signal).then(
      (days) => !stop.signal.aborted && setResult({ days }),
      () => !stop.signal.aborted && setResult('error'),
    );
    return () => stop.abort();
  }, [start, end, attempt]);
  return { result, retry: () => setAttempt((n) => n + 1) };
}

export default function Weather({ plan, onOpenGuide }: { plan: Plan; onOpenGuide: (id: string) => void }) {
  const range = forecastWindow(plan);
  const forecast = range.kind === 'forecast';
  const { result, retry } = useForecast(forecast ? range.start : '', forecast ? range.end : '');
  const box = useRef<HTMLElement>(null);
  const days = forecast && typeof result === 'object' ? result.days : null;

  return (
    <section ref={box} tabIndex={-1} className="cbi-thoi-tiet" aria-label="Thời tiết">
      <Icon name="thoi-tiet" />
      <div>
        {!forecast ? (
          <>
            <p>
              <strong>{CLIMATE.summary}</strong>
            </p>
            <p className="cbi-phu">
              Số trung bình tháng 1. {TEMPERATURE}{' '}
              {range.kind === 'later' && `Có dự báo từ 7 giờ sáng ngày ${shortDate(range.from)}.`}
              {range.kind === 'past' && 'Ngày đi đã qua.'}
            </p>
            <button type="button" className="cbi-chu" onClick={() => onOpenGuide('thoi-tiet')}>
              Thời tiết trong Cẩm nang
            </button>
          </>
        ) : result === 'error' ? (
          <p className="cbi-loi-dong">
            Chưa tải được dự báo.{' '}
            <button type="button" className="cbi-nut" onClick={() => {
              box.current?.focus({ preventScroll: true }); // nút biến mất trong lúc tải lại
              retry();
            }}>
              Thử lại
            </button>
          </p>
        ) : !days ? (
          <p className="cbi-phu">Đang tải dự báo…</p>
        ) : (
          <>
            <ul className="cbi-du-bao">
              {tripDays(plan).map((n) => {
                const day = days.find((d) => d.date === toISO(dayDate(plan, n)!));
                return (
                  <li key={n}>
                    <strong>{dayLabel(plan, n)}</strong>
                    <span>
                      {day
                        ? `${weatherPhrase(day.code)}, ${Math.round(day.min)}-${Math.round(day.max)}°C${day.rain === null ? '' : `, khả năng mưa ${day.rain}%`}`
                        : 'Chưa có dự báo cho ngày này.'}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="cbi-phu">
              Buôn Ma Thuột, theo{' '}
              <a className="cbi-nguon" href="https://open-meteo.com/" target="_blank" rel="noreferrer">
                Open-Meteo
              </a>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
