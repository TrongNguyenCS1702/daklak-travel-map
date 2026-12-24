// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CULTURE_SECTION_IDS } from '../data/types';
import CultureGuide, { type CultureSection } from './CultureGuide';

const fixture: CultureSection[] = CULTURE_SECTION_IDS.map((id, i) => ({
  id,
  title: `Mục ${i + 1} ${id}`,
  body: `Đoạn mở đầu của ${id}.\n\n- ý **chính** một\n- ý hai`,
  sources: ['https://vietnam.travel/x', 'Báo Đắk Lắk'],
}));

describe('CultureGuide', () => {
  it('renders all six sections in spec order', () => {
    render(<CultureGuide sections={fixture} onClose={() => {}} />);
    const titles = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(titles).toEqual(fixture.map((s) => s.title));
  });
  it('opening with section id scrolls/highlights that section', () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const { container } = render(<CultureGuide sections={fixture} openId="cong-chieng" onClose={() => {}} />);
    const hl = container.querySelector('.is-highlighted')!;
    expect(hl.getAttribute('data-section')).toBe('cong-chieng');
    expect(hl).toHaveAttribute('aria-current', 'true');
    expect(container.querySelectorAll('.is-highlighted')).toHaveLength(1);
    expect(scroll).toHaveBeenCalled();
  });
  it('every section lists at least one source', () => {
    const { container } = render(<CultureGuide sections={fixture} onClose={() => {}} />);
    for (const art of container.querySelectorAll('article')) {
      expect(within(art as HTMLElement).getAllByRole('listitem').length).toBeGreaterThanOrEqual(1);
      expect(art.querySelector('.culture__sources li')).not.toBeNull();
    }
  });
  it('renders bullets and bold, and closes', () => {
    const onClose = vi.fn();
    const { container } = render(<CultureGuide sections={[fixture[0]]} onClose={onClose} />);
    expect(container.querySelectorAll('.culture__body li')).toHaveLength(2);
    expect(container.querySelector('.culture__body strong')?.textContent).toBe('chính');
    screen.getByRole('button', { name: 'Đóng phần văn hóa' }).click();
    expect(onClose).toHaveBeenCalled();
  });
});
