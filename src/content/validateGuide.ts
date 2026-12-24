import type { Place } from '../data/types';

const BLOCK_TYPES = ['facts', 'list', 'checklist', 'warning', 'text', 'markdown'];
const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);

/**
 * Trả về danh sách lỗi của cẩm nang (rỗng là hợp lệ). `photoExists` chỉ truyền khi chạy test,
 * vì trình duyệt không đọc được thư mục ảnh.
 */
export function validateGuide(
  sections: unknown,
  places: Place[],
  photoExists?: (src: string) => boolean,
): string[] {
  if (!Array.isArray(sections)) return ['cẩm nang phải là mảng'];
  const errors: string[] = [];
  const byId = new Map(places.map((p) => [p.id, p]));
  const seen = new Set<string>();

  for (const s of sections) {
    const err = (m: string) => errors.push(`${s?.id}: ${m}`);
    if (!isStr(s?.id) || !isStr(s.title)) err('thiếu id hoặc title');
    else if (seen.has(s.id)) err('trùng id mục');
    else seen.add(s.id);

    const sourceIds = new Set<string>();
    for (const src of list(s?.sources)) {
      if (!isStr(src?.id) || !isStr(src.title)) err('nguồn thiếu id hoặc title');
      if (!isStr(src?.url) || !src.url.startsWith('https://')) err(`nguồn ${src?.id} phải là URL https`);
      sourceIds.add(src?.id);
    }
    const checkSources = (ids: unknown) => {
      for (const id of list(ids)) if (!sourceIds.has(id)) err(`không có nguồn ${id}`);
    };

    if (list(s?.blocks).length === 0) err('thiếu blocks');
    for (const b of list(s?.blocks)) {
      if (!BLOCK_TYPES.includes(b?.type)) err(`loại khối lạ: ${b?.type}`);
      if (b?.type === 'text' || b?.type === 'markdown') {
        if (!isStr(b.text)) err('khối chữ trống');
        checkSources(b.sourceIds);
        continue;
      }
      for (const item of list(b?.items)) {
        if (!isStr(item?.label)) err('mục thiếu label');
        checkSources(item?.sourceIds);
        if (item?.site && (!isStr(item.site.name) || !String(item.site.url).startsWith('https://'))) err('trang của mục phải có tên và URL https');
        if (item?.checkedAt !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(item.checkedAt)) err('ngày xem sai dạng');
        for (const id of list(item?.placeIds)) {
          const p = byId.get(id);
          if (!p) err(`không có điểm ${id}`);
          else if (p.hidden) err(`điểm ${id} đang ẩn`);
        }
      }
    }

    for (const ph of list(s?.photos)) {
      for (const k of ['src', 'credit', 'license', 'sourceUrl', 'alt'])
        if (!isStr(ph?.[k])) err(`ảnh thiếu ${k}`);
      if (isStr(ph?.sourceUrl) && !ph.sourceUrl.startsWith('https://')) err('nguồn ảnh phải là URL https');
      if (photoExists && isStr(ph?.src) && !photoExists(ph.src)) err(`không có file ảnh ${ph.src}`);
    }
  }
  return errors;
}
