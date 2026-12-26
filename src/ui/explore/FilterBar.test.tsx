// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { VISIBLE_PLACES } from '../../data/places';
import type { Place } from '../../data/types';
import { driveMinutes } from '../../lib/driveTime';
import { filterBy, NO_FILTERS, type Filters, type SortKey } from '../../lib/filters';
import FilterBar from './FilterBar';

afterEach(cleanup);

const ctx = { liked: new Set<string>(), planned: new Set<string>(), drive: driveMinutes };

/** Dữ liệu giả: không trông vào việc places.json đã có điểm check-in hay chưa. */
const PLAIN = VISIBLE_PLACES.map(({ checkin: _, ...p }) => p as Place);
const WITH_CHECKIN = PLAIN.map((p) => (p.id === 'ho-lak' || p.id === 'dray-nur' ? { ...p, checkin: true as const } : p));

function Harness({ wide = false, start = NO_FILTERS as Filters, pool = PLAIN }) {
  const [filters, setFilters] = useState(start);
  const [sort, setSort] = useState<SortKey>('nen');
  return (
    <FilterBar value={filters} onChange={setFilters} sort={sort} onSort={setSort} pool={pool} query="" ctx={ctx} total={10} wide={wide} />
  );
}

const button = (name: string | RegExp) => screen.queryByRole('button', { name });

describe('FilterBar on a wide screen', () => {
  it('shows the five kinds and a "Lọc" button, not every need chip', () => {
    render(<Harness wide />);
    const kinds = screen.getByRole('group', { name: 'Lọc địa điểm theo loại' });
    expect(within(kinds).getAllByRole('button')).toHaveLength(5);
    expect(button('Lọc')).toBeInTheDocument();
    expect(button('Miễn phí')).toBeNull();
    expect(button('Ăn trưa')).toBeNull();
  });

  it('keeps a need that is on as a chip that turns it off, and counts it', () => {
    render(<Harness wide start={{ categories: [], needs: ['mien-phi'] }} />);
    expect(button('Lọc (1)')).toBeInTheDocument();
    fireEvent.click(button('Miễn phí')!);
    expect(button('Miễn phí')).toBeNull();
    expect(button('Lọc')).toBeInTheDocument();
  });

  it('opens the filter sheet with every need', () => {
    render(<Harness wide />);
    fireEvent.click(button('Lọc')!);
    const sheet = screen.getByRole('dialog', { name: 'Lọc điểm' });
    fireEvent.click(within(sheet).getByRole('button', { name: /^Miễn phí/ }));
    expect(button('Lọc (1)')).toBeInTheDocument();
  });
});

describe('the "Check-in" filter', () => {
  const names = () => screen.getAllByRole('button').map((b) => b.textContent);

  it('is not there while no place has it', () => {
    render(<Harness />);
    expect(button(/^Check-in/)).toBeNull();
    cleanup();
    render(<Harness wide />);
    expect(button(/^Check-in/)).toBeNull();
  });

  it('is the first chip after "Lọc" on a phone', () => {
    render(<Harness pool={WITH_CHECKIN} start={{ categories: ['thien-nhien'], needs: [] }} />);
    expect(names().slice(0, 2)).toEqual(['Lọc (1)', 'Check-in']);
    fireEvent.click(button('Check-in')!);
    expect(button('Check-in')).toHaveAttribute('aria-pressed', 'true');
    expect(names().slice(0, 2)).toEqual(['Lọc (2)', 'Check-in']);
  });

  it('sits next to the five kinds on a wide screen, and only once', () => {
    render(<Harness wide pool={WITH_CHECKIN} />);
    const kinds = screen.getByRole('group', { name: 'Lọc địa điểm theo loại' });
    expect(within(kinds).getAllByRole('button')).toHaveLength(6);
    fireEvent.click(button('Check-in')!);
    expect(screen.getAllByRole('button', { name: 'Check-in' })).toHaveLength(1);
    expect(button('Lọc (1)')).toBeInTheDocument();
  });

  it('cuts across every kind', () => {
    const got = filterBy(WITH_CHECKIN, '', { categories: [], needs: ['checkin'] }, ctx).map((p) => p.id);
    expect(got.sort()).toEqual(['dray-nur', 'ho-lak']);
  });
});

describe('the row on a phone', () => {
  const names = () => screen.getAllByRole('button').map((b) => b.textContent);
  const FIXED = ['Check-in', 'Ăn uống', 'Cà phê', 'Thiên nhiên', 'Buôn làng'];

  it('keeps to a few chips whose order never changes when pressed', () => {
    render(<Harness pool={WITH_CHECKIN} />);
    expect(names()).toEqual(['Lọc', ...FIXED]);
    fireEvent.click(button('Thiên nhiên')!);
    expect(names()).toEqual(['Lọc (1)', ...FIXED]);
    fireEvent.click(button('Check-in')!);
    expect(names()).toEqual(['Lọc (2)', ...FIXED]);
  });

  it('shows another filter only while it is on, at the end, and gives the focus back to "Lọc"', async () => {
    render(<Harness pool={WITH_CHECKIN} start={{ categories: ['luu-tru'], needs: ['mien-phi'] }} />);
    expect(names().slice(0, 6)).toEqual(['Lọc (2)', ...FIXED]);
    expect(names().slice(6).map((n) => n!.toLowerCase())).toEqual(['chỗ ngủ', 'miễn phí']);
    fireEvent.click(button('Miễn phí')!);
    expect(button('Miễn phí')).toBeNull();
    await waitFor(() => expect(button('Lọc (1)')).toHaveFocus());
  });
});
