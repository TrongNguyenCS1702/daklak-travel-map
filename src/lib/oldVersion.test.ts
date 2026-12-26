// @vitest-environment jsdom
/**
 * Bản đang chạy trên web (trước đợt 2) có thể còn mở ở tab khác, hay được service worker đưa ra lại lúc sóng
 * yếu. Nó đọc `dl-plan-v2`, `dl-prep-v1`, bỏ mọi thứ nó không biết rồi ghi đè lại. `oldApp` bắt chước đúng
 * chừng đó; bản mới không được mất gì vì nó.
 */
import { act, cleanup, renderHook } from '@testing-library/react';
import { PLACES } from '../data/places';
import { addToSlot } from './itinerary';
import { emptyPrep, loadPrep, savePrep } from './prep';
import { usePlanSession } from './usePlanSession';

const ids = new Set(PLACES.map((p) => p.id));
const OLD_SLOTS = ['1-sang', '1-chieu', '1-toi', '2-sang', '2-chieu', '2-toi'];
const slots = { '1-sang': ['dray-nur'], '1-chieu': ['ho-lak'], '1-toi': [], '2-sang': [], '2-chieu': [], '2-toi': [] };
const seed = () => localStorage.setItem('dl-plan-v2', JSON.stringify({ v: 2, days: 2, slots, unscheduled: [], custom: {}, notes: {} }));

const oldApp = {
  /** Mở trang hay nghe tab khác: đọc, giữ những gì nó biết, lưu lại. */
  plan() {
    const raw = JSON.parse(localStorage.getItem('dl-plan-v2') ?? 'null') ?? { v: 2, days: 2, slots, unscheduled: [], custom: {}, notes: {} };
    const kept = Object.fromEntries(OLD_SLOTS.map((k) => [k, raw.slots[k] ?? []]));
    localStorage.setItem('dl-plan-v2', JSON.stringify({ ...raw, slots: kept }));
  },
  prep() {
    const { v = 1, done = [], items = [], rows = [] } = JSON.parse(localStorage.getItem('dl-prep-v1') ?? '{}');
    localStorage.setItem('dl-prep-v1', JSON.stringify({ v, done, items, rows }));
  },
};

const open = () => renderHook(() => usePlanSession(ids));
const lunch = (s: ReturnType<typeof open>) =>
  act(() => void s.result.current.change(addToSlot(s.result.current.plan, 'bun-chia-co-cuc', '1-trua'), 'them'));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it('tab cũ còn mở ghi đè lịch của nó: tab mới giữ nguyên lịch mình', () => {
  seed();
  const tab = open();
  lunch(tab);
  oldApp.plan();
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key: 'dl-plan-v2' })));
  expect(tab.result.current.plan.slots['1-trua']).toEqual(['bun-chia-co-cuc']);
  tab.unmount();
  expect(open().result.current.plan.slots['1-trua']).toEqual(['bun-chia-co-cuc']);
});

it('mở lại bằng bản cũ rồi về bản mới: không mất buổi trưa', () => {
  seed();
  const tab = open();
  lunch(tab);
  tab.unmount();
  oldApp.plan();
  expect(open().result.current.plan.slots['1-trua']).toEqual(['bun-chia-co-cuc']);
});

it('lịch đã lưu từ bản cũ được mang sang, và khoá cũ không bị ghi', () => {
  seed();
  const before = localStorage.getItem('dl-plan-v2');
  const tab = open();
  expect(tab.result.current.plan.slots['1-chieu']).toEqual(['ho-lak']);
  lunch(tab);
  expect(localStorage.getItem('dl-plan-v2')).toBe(before);
});

it('phần chuẩn bị: bản cũ lưu không làm mất cách đi và khoản đã xoá', () => {
  savePrep({ ...emptyPrep(), done: ['a'], xe: 'xe-may', bo: ['diem:banh-uot-ba-tui'] });
  oldApp.prep();
  expect(loadPrep()).toMatchObject({ done: ['a'], xe: 'xe-may', bo: ['diem:banh-uot-ba-tui'] });
});

it('phần chuẩn bị đã lưu từ bản cũ được mang sang, và khoá cũ không bị ghi', () => {
  const old = JSON.stringify({ v: 1, done: ['a'], items: [], rows: [] });
  localStorage.setItem('dl-prep-v1', old);
  expect(loadPrep().done).toEqual(['a']);
  savePrep({ ...loadPrep(), done: ['a', 'b'] });
  expect(localStorage.getItem('dl-prep-v1')).toBe(old);
  expect(loadPrep().done).toEqual(['a', 'b']);
});
