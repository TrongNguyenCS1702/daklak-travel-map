// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { emptyPlan, type Plan } from './itinerary';
import { encodePlan } from './shareCodec';
import { loadStoredPlan, storePlan } from './storage';
import { usePlanSession } from './usePlanSession';

const known = new Set(['ho-lak', 'dray-nur']);
const mine: Plan = { ...emptyPlan(3), unscheduled: ['ho-lak'] };
const shared: Plan = { ...emptyPlan(2), unscheduled: ['dray-nur'] };

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

describe('usePlanSession', () => {
  it('keeping my plan forgets edits made to the shared one, so undo cannot bring it back', () => {
    storePlan(mine);
    window.history.replaceState(null, '', `/#p=${encodePlan(shared)}`);
    const { result } = renderHook(() => usePlanSession(known));
    act(() => result.current.change({ ...result.current.plan, unscheduled: ['dray-nur', 'ho-lak'] }));
    act(() => result.current.chooseShared(false));
    expect(result.current.undoLabel).toBeNull();
    act(() => result.current.undo());
    expect(result.current.plan).toEqual(mine);
    expect(loadStoredPlan(known)).toEqual(mine);
  });
});
