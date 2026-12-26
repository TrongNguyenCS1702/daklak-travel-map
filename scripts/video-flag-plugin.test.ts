import { describe, expect, it } from 'vitest';
import videoIds from 'virtual:video-thay-anh';
import { videoOnly } from './video-flag-plugin';

describe('places whose video stands in for the photo', () => {
  it('are those with a video and no photo, on the card or later', () => {
    const places = ['anh', 'anh-sau', 'video', 'nhieu', 'rong', 'trang'].map((id) => ({ id, photos: id === 'anh' ? [1] : [] }));
    const details = { 'anh-sau': { photos: [1] }, video: {} };
    const videos = { anh: { id: 'a' }, 'anh-sau': { id: 'b' }, video: { id: 'c' }, nhieu: [{ id: 'd' }, { id: 'e' }], rong: [] };
    expect(videoOnly({ places, details, videos })).toEqual(['video', 'nhieu']);
  });

  it('reach the app as a short list of ids', () => {
    expect(videoIds.length).toBeGreaterThan(0);
    expect(videoIds.every((id) => /^[a-z0-9-]+$/.test(id))).toBe(true);
    // Nằm trong gói chính: phải nhẹ.
    expect(videoIds.join(' ').length).toBeLessThan(2500);
  });
});
