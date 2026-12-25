// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PLACES } from '../../data/places';
import { driveMinutes } from '../../lib/driveTime';
import { addCustom, emptyPlan, SLOT_CAPACITY } from '../../lib/itinerary';
import { nearText } from './dayText';
import { useWarningNews } from './useWarningNews';

const place = (id: string) => PLACES.find((p) => p.id === id)!;
const NONE = new Set<string>();
const morning = (over: number) => addCustom(emptyPlan(2), '1-sang', { title: 'Đi chợ', durationMin: SLOT_CAPACITY.sang + over });

describe('warnings read out', () => {
  it('stays quiet about "sát giờ" and reads it once it becomes a real overrun', () => {
    const { result, rerender } = renderHook(({ plan }) => useWarningNews(plan, PLACES, driveMinutes, NONE), {
      initialProps: { plan: morning(0) },
    });
    rerender({ plan: morning(5) });
    expect(result.current).toBe('');
    rerender({ plan: morning(40) });
    expect(result.current).toContain('Quá 40 phút.');
  });
});

describe('legs to the far side of Lak lake', () => {
  it('say "đi" with a boat, and no boat between two places on that side', () => {
    expect(nearText(20, place('y-lak-restaurant'), place('buon-jun'))).toMatch(/^Đi 20 phút gồm thuyền, /);
    expect(nearText(5, place('y-lak-restaurant'), place('lak-tented-camp'))).toMatch(/^Đi 5 phút, /);
    expect(nearText(20, place('buon-jun'), place('lak-tented-camp'))).toMatch(/^Đi 20 phút gồm thuyền, /);
    expect(nearText(20, place('buon-jun'), place('ho-lak'))).toMatch(/^Lái 20 phút, /);
  });
});
