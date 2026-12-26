// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { VISIBLE_PLACES } from '../../data/places';
import { driveMinutes } from '../../lib/driveTime';
import { NO_FILTERS, type Filters, type SortKey } from '../../lib/filters';
import FilterBar from './FilterBar';

afterEach(cleanup);

const ctx = { liked: new Set<string>(), planned: new Set<string>(), drive: driveMinutes };

function Harness({ wide = false, start = NO_FILTERS as Filters }) {
  const [filters, setFilters] = useState(start);
  const [sort, setSort] = useState<SortKey>('nen');
  return (
    <FilterBar value={filters} onChange={setFilters} sort={sort} onSort={setSort} pool={VISIBLE_PLACES} query="" ctx={ctx} total={10} wide={wide} />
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
