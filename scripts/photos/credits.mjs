/** Mục của ảnh ghép (make-og.mjs ghi) không đến từ Commons: giữ lại khi ghi danh sách mới. */
export const keepDerived = (old, fresh) => (old['og.jpg'] ? { ...fresh, 'og.jpg': old['og.jpg'] } : fresh);
