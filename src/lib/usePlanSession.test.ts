// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { emptyPlan, type DayLength, type Plan } from './itinerary';
import { encodePlan } from './shareCodec';
import { DAMAGED_KEY, loadStoredPlan, STORAGE_KEY, storePlan } from './storage';
import { READ_ONLY_TEXT, usePlanSession } from './usePlanSession';

const known = new Set(['ho-lak', 'dray-nur']);
const mine: Plan = { ...emptyPlan(3), unscheduled: ['ho-lak'] };
const shared: Plan = { ...emptyPlan(2), unscheduled: ['dray-nur'] };
const suggested: Record<DayLength, Plan> = {
  2: { ...emptyPlan(2), slots: { ...emptyPlan(2).slots, '1-sang': ['dray-nur', 'gone'] } },
  2.5: { ...emptyPlan(2.5), slots: { ...emptyPlan(2.5).slots, '1-sang': ['ho-lak'] } },
  3: emptyPlan(3),
};
const start = () => renderHook(() => usePlanSession(known, suggested));
const openShared = () => window.history.replaceState(null, '', `/#p=${encodePlan(shared)}`);

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

describe('usePlanSession: shared plan', () => {
  it('refuses every edit while the shared plan is only being viewed', () => {
    storePlan(mine);
    openShared();
    const { result } = start();
    act(() => void result.current.change({ ...shared, unscheduled: [] }, 'Đã bỏ.'));
    expect(result.current.plan).toEqual(shared);
    expect(result.current.message).toMatchObject({ text: READ_ONLY_TEXT, undo: false });
    expect(loadStoredPlan(known)).toEqual(mine);
    act(() => result.current.chooseShared(false));
    expect(result.current.plan).toEqual(mine);
    expect(result.current.undoLabel).toBeNull();
    expect(loadStoredPlan(known)).toEqual(mine);
  });
  it('using the shared plan keeps my old one one undo away', () => {
    storePlan(mine);
    openShared();
    const { result } = start();
    act(() => result.current.chooseShared(true));
    expect(loadStoredPlan(known)).toEqual(shared);
    expect(result.current.message?.undo).toBe(true);
    act(() => result.current.undo());
    expect(result.current.plan).toEqual(mine);
    expect(loadStoredPlan(known)).toEqual(mine);
  });
});

describe('usePlanSession: first visit', () => {
  it('shows the 2,5 day suggestion without storing anything', () => {
    const { result } = start();
    expect(result.current.trial).toBe(true);
    expect(result.current.plan).toEqual(suggested[2.5]);
    act(() => result.current.previewDays(2));
    expect(result.current.plan.slots['1-sang']).toEqual(['dray-nur']);
    expect(result.current.undoLabel).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
  it('accepting stores it', () => {
    const { result } = start();
    act(() => result.current.accept());
    expect(result.current.trial).toBe(false);
    expect(loadStoredPlan(known)).toEqual(suggested[2.5]);
  });
  it('an edit counts as accepting and says so', () => {
    const { result } = start();
    act(() => void result.current.change({ ...result.current.plan, unscheduled: ['dray-nur'] }, 'Đã thêm.'));
    expect(result.current.trial).toBe(false);
    expect(result.current.message?.text).toBe('Đã dùng lịch gợi ý. Đã thêm.');
    expect(loadStoredPlan(known)?.unscheduled).toEqual(['dray-nur']);
  });
  it('can start from an empty plan, and undo brings the suggestion back', () => {
    const { result } = start();
    act(() => result.current.startEmpty());
    expect(result.current.plan).toEqual(emptyPlan(2.5));
    expect(loadStoredPlan(known)).toEqual(emptyPlan(2.5));
    act(() => result.current.undo());
    expect(result.current.plan).toEqual(suggested[2.5]);
  });
  it('is not a trial once a plan is stored, even an empty one', () => {
    storePlan(emptyPlan(2));
    expect(start().result.current.trial).toBe(false);
  });
  it('tells about a damaged stored plan and keeps a copy', () => {
    localStorage.setItem(STORAGE_KEY, '{oops');
    const { result } = start();
    expect(result.current.damaged).toBe(true);
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{oops');
    expect(localStorage.getItem(DAMAGED_KEY)).toBe('{oops');
  });
});

describe('usePlanSession: messages', () => {
  it('announces a change with undo, stays quiet for keyed edits, and says when undone', () => {
    storePlan(mine);
    const { result } = start();
    act(() => void result.current.change({ ...mine, unscheduled: [] }, 'Đã bỏ Hồ Lắk.'));
    expect(result.current.message).toMatchObject({ text: 'Đã bỏ Hồ Lắk.', undo: true });
    act(() => void result.current.change({ ...result.current.plan, notes: { 'ho-lak': 'a' } }, 'Đã ghi chú.', 'note:ho-lak'));
    expect(result.current.message).toBeNull();
    act(() => result.current.undo());
    expect(result.current.message).toMatchObject({ text: 'Đã hoàn tác.', undo: false });
  });
});
