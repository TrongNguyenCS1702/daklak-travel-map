// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { dropPhones, linkPhones } from './phones';

const links = (text: string) => {
  const { container, unmount } = render(<p>{linkPhones(text)}</p>);
  expect(container.textContent).toBe(text);
  const found = [...container.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]);
  unmount();
  return found;
};

describe('linkPhones', () => {
  it.each([
    ['Gọi 0866 526 439.', '0866 526 439', 'tel:0866526439'],
    ['ĐT 0262 3851 135, cấp cứu 24/24', '0262 3851 135', 'tel:02623851135'],
    ['Số 0262.385.1135.', '0262.385.1135', 'tel:02623851135'],
    ['Zalo 0905-123-456 đến 22h', '0905-123-456', 'tel:0905123456'],
    ['Gọi +84 866 526 439 đặt xe', '+84 866 526 439', 'tel:+84866526439'],
    ['+84262 3851 135', '+84262 3851 135', 'tel:+842623851135'],
    ['(0866526439) 2 xe', '0866526439', 'tel:0866526439'],
    ['ĐT (0262) 3851135.', '(0262) 3851135', 'tel:02623851135'],
    ['(028) 3822 1234 nhé', '(028) 3822 1234', 'tel:02838221234'],
  ])('links the number in %j', (text, shown, href) => {
    expect(links(text)).toEqual([[shown, href]]);
  });

  it('links two numbers in one line', () => {
    expect(links('ĐT 0262 3851 135, hotline 0262 3841 649.')).toHaveLength(2);
  });

  it.each([
    ['Gọi 0866526439/0905123456.', ['tel:0866526439', 'tel:0905123456']],
    ['ĐT 0262 3851 135/0262 3841 649', ['tel:02623851135', 'tel:02623841649']],
    ['(0262) 3851135 / (0262) 3841649', ['tel:02623851135', 'tel:02623841649']],
  ])('links both numbers in %j', (text, hrefs) => {
    expect(links(text).map(([, href]) => href)).toEqual(hrefs);
  });

  it.each([
    'Mã 12/0905123456',
    '0905123456/2 người',
    'Khoảng 600.000-900.000đ/ngày, 7 chỗ khoảng 800.000-1.100.000đ.',
    '18.040đ/lít (vùng 1), 18.400đ/lít (vùng 2).',
    'Giá 0.900.000.000đ',
    '0900 000 000đ',
    'Kỳ giá từ 15h ngày 17/12/2026',
    'Từ 2016 đến 2026, tức 2016-2026',
    'Ngày 08.09.2026-10.09.2026',
    'Ngày 08-09-2026',
    '7:00-17:00, 0-14 tuổi',
    'B04-L13 Lê Vụ',
    'Mã 10866526439',
    'Gọi 113, 114 hoặc 115',
  ])('leaves %j alone', (text) => {
    expect(links(text)).toEqual([]);
  });

  it('gives the link no extra accessible text', () => {
    render(<p>{linkPhones('Gọi 0866 526 439')}</p>);
    expect(screen.getByRole('link')).toHaveAccessibleName('0866 526 439');
  });
});

// Safari trước 16.4 không nạp được đoạn mã có lookbehind: mất luôn số khẩn cấp.
describe('old Safari', () => {
  const sources = import.meta.glob(['../../**/*.{ts,tsx}', '!../../**/*.test.*'], { query: '?raw', import: 'default', eager: true });
  it('has no lookbehind regex in the shipped source', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50);
    expect(Object.entries(sources).filter(([, text]) => /\(\?<[=!]/.test(text as string)).map(([file]) => file)).toEqual([]);
  });
});

describe('dropPhones', () => {
  it.each([
    ['Đặt trên yokdonnationalpark.vn hoặc gọi 0961 382 323. Số khách tuỳ số voi.', 'Đặt trên yokdonnationalpark.vn hoặc gọi điện. Số khách tuỳ số voi.'],
    ['Đặt qua hotline 0961 382 323 vì tuỳ số voi.', 'Đặt qua hotline vì tuỳ số voi.'],
    ['Đặt tour trước qua 0847 389 779.', 'Đặt tour trước qua điện thoại.'],
    ['Gọi trước nếu đi đông: 0899 374 360.', 'Gọi trước nếu đi đông.'],
    ['Gọi 0262 6255 552 trước ít nhất 30 phút.', 'Gọi điện trước ít nhất 30 phút.'],
    ['Giờ mở 7:00-18:00. Hotline 0899 355 368.', 'Giờ mở 7:00-18:00.'],
    ['Gọi 0961 382 323, 0262 3783 049 để giữ chỗ.', 'Gọi điện để giữ chỗ.'],
    ['Không có số nào.', 'Không có số nào.'],
  ])('%s', (before, after) => expect(dropPhones(before)).toBe(after));
});
