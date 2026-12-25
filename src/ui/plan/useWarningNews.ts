/** Cảnh báo vừa phát sinh do người dùng đổi lịch, để trình đọc màn hình đọc lên; có sẵn từ đầu thì không. */
import { useEffect, useRef, useState } from 'react';
import type { Place } from '../../data/types';
import { dayWarnings, walkDay } from '../../lib/daySummary';
import type { Plan } from '../../lib/itinerary';
import { tripDays } from '../../lib/tripDate';
import { itemName } from './board';
import { warningText } from './dayText';

export function useWarningNews(plan: Plan, places: Place[], drive: (a: string, b: string) => number, liked: ReadonlySet<string>) {
  const seen = useRef<Set<string> | null>(null);
  const [news, setNews] = useState('');
  useEffect(() => {
    const ctx = { places, drive, liked };
    const byId = new Map(places.map((p) => [p.id, p]));
    const now = new Map<string, string>();
    for (const day of tripDays(plan)) {
      const warnings = dayWarnings(plan, day, ctx);
      if (!warnings.length) continue;
      const times = new Map(walkDay(plan, day, ctx).flatMap((w) => w.line.map((t) => [t.id, t] as const)));
      for (const w of warnings) {
        // "Sát giờ" không phải cảnh báo; bỏ ở đây thì lúc thành quá giờ thật mới được đọc.
        if (w.kind === 'qua-gio' && w.minor) continue;
        const id = w.kind === 'dong-cua' || w.kind === 'mat-hoang-hon' ? w.placeId : undefined;
        const { title, detail } = warningText(w, plan, day, id ? times.get(id) : undefined);
        const about = id ? `, ${itemName(plan, byId, id)}` : '';
        now.set(`${w.kind}:${day}:${id ?? ('slot' in w ? w.slot : '')}`, `Ngày ${day}${about}: ${title} ${detail ?? ''}`.trim());
      }
    }
    const before = seen.current;
    seen.current = new Set(now.keys());
    if (before) setNews([...now].filter(([key]) => !before.has(key)).map(([, text]) => text).join(' '));
  }, [plan.slots, plan.days, plan.dayStart, plan.startDate, plan.custom, places, drive, liked]);
  return news;
}
