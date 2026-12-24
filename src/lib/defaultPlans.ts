import type { DayLength, Plan } from './itinerary';

// Từ spec §5.5.
const day1 = {
  '1-sang': ['yok-don-voi'],
  '1-chieu': ['cau-treo-buon-don', 'mo-vua-voi'],
  '1-toi': ['banh-uot-ba-tui', 'cho-dem-bmt'],
};
const day2 = {
  '2-sang': ['ho-lak', 'buon-jun'],
  '2-chieu': ['dray-nur'],
  '2-toi': ['antenna-glamping'],
};

const make = (days: DayLength, extra: Plan['slots']): Plan => ({
  v: 2,
  days,
  slots: { ...day1, ...day2, ...extra },
  unscheduled: [],
  custom: {},
  notes: {},
});

export const DEFAULT_PLANS: Record<DayLength, Plan> = {
  2: make(2, {}),
  2.5: make(2.5, { '3-sang': ['bao-tang-the-gioi-ca-phe', 'ako-dhong'] }),
  3: make(3, {
    '3-sang': ['bao-tang-the-gioi-ca-phe', 'ako-dhong'],
    '3-chieu': ['ho-ea-kao'],
    '3-toi': ['kbin-camp'],
  }),
};
