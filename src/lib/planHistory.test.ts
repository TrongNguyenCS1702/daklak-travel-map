// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { emptyPlan, type Plan } from './itinerary';
import { usePlanHistory } from './planHistory';

const at = (n: number): Plan => ({ ...emptyPlan(2), unscheduled: [`p${n}`] });
const start = () => renderHook(() => usePlanHistory(at(0)));

describe('usePlanHistory', () => {
  it('undoes commits one by one and shows the label of the next undo', () => {
    const { result } = start();
    expect(result.current.undoLabel).toBeNull();
    act(() => result.current.commit(at(1), 'Thêm'));
    act(() => result.current.commit(at(2), 'Xoá'));
    expect(result.current.undoLabel).toBe('Xoá');
    act(() => result.current.undo());
    expect(result.current.plan).toEqual(at(1));
    expect(result.current.undoLabel).toBe('Thêm');
    act(() => result.current.undo());
    act(() => result.current.undo());
    expect(result.current.plan).toEqual(at(0));
    expect(result.current.undoLabel).toBeNull();
  });

  it('adds no step when nothing visible changed', () => {
    const { result } = start();
    act(() => result.current.commit(at(0), 'Không đổi'));
    expect(result.current.undoLabel).toBeNull();
  });

  it('keeps the last 20 steps', () => {
    const { result } = start();
    for (let i = 1; i <= 25; i++) act(() => result.current.commit(at(i), `b${i}`));
    for (let i = 0; i < 30; i++) act(() => result.current.undo());
    expect(result.current.plan).toEqual(at(5));
  });

  it('replace swaps the plan without adding a step', () => {
    const { result } = start();
    act(() => result.current.commit(at(1), 'Thêm'));
    act(() => result.current.replace(at(9)));
    expect(result.current.plan).toEqual(at(9));
    expect(result.current.undoLabel).toBe('Thêm');
    act(() => result.current.undo());
    expect(result.current.plan).toEqual(at(0));
  });

  it('handles two commits in the same tick and keeps stable callbacks', () => {
    const { result } = start();
    const { commit, undo, replace } = result.current;
    act(() => {
      result.current.commit(at(1), 'một');
      result.current.commit(at(2), 'hai');
    });
    act(() => result.current.undo());
    expect(result.current.plan).toEqual(at(1));
    expect(result.current).toMatchObject({ commit, undo, replace });
  });
});

describe('usePlanHistory with a key', () => {
  it('folds following edits of the same thing into one undo step', () => {
    const { result } = start();
    act(() => result.current.commit(at(1), 'Ghi chú', 'note:a'));
    act(() => result.current.commit(at(2), 'Ghi chú', 'note:a'));
    act(() => result.current.undo());
    expect(result.current.plan).toEqual(at(0));
  });
});

describe('usePlanHistory: keyed steps after undo', () => {
  it('does not merge new typing into an older step that undo brought back to the top', () => {
    const { result } = start();
    act(() => result.current.commit(at(1), 'Ghi chú', 'note:a'));
    act(() => result.current.commit(at(2), 'Khác'));
    act(() => result.current.undo());
    act(() => result.current.commit(at(3), 'Ghi chú', 'note:a'));
    act(() => result.current.undo());
    expect(result.current.plan).toEqual(at(1));
  });
  it('drops a keyed step that ended where it began', () => {
    const { result } = start();
    act(() => result.current.commit(at(1), 'Ghi chú', 'note:a'));
    act(() => result.current.commit(at(0), 'Ghi chú', 'note:a'));
    expect(result.current.undoLabel).toBeNull();
  });
});
