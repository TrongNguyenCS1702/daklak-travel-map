/**
 * Id các mục Cẩm nang, đúng thứ tự. Để địa chỉ `#/cam-nang/<id>` nhận đúng ngay mà không phải tải chữ của
 * Cẩm nang. Thêm hay bỏ mục trong guide.json thì sửa ở đây (guideIds.test.ts nhắc).
 */
import { CULTURE_SECTION_IDS } from '../data/types';

export const GUIDE_IDS: string[] = [
  'hoi-nhanh', 'toi-bmt', 'di-lai', 'ngu-o-dau', 'an-gi', 'buoi-toi', 'thoi-tiet', 'chi-phi',
  'do-mang-theo', 'dat-truoc', 'an-toan', 'mua-gi-ve', ...CULTURE_SECTION_IDS,
];
