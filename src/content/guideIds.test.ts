import { describe, expect, it } from 'vitest';
import { GUIDE } from './guide';
import { GUIDE_IDS } from './guideIds';

describe('guide section ids', () => {
  // Địa chỉ `#/cam-nang/<id>` phải nhận đúng ngay, trước khi chữ của Cẩm nang tải về.
  it('lists exactly the sections of the guide', () => {
    expect(GUIDE_IDS).toEqual(GUIDE.map((s) => s.id));
  });
});
