const DATE = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
/** "2026-12-25" thành "25/12/2026". */
export const day = (iso: string): string => DATE.format(new Date(iso));
