import places from '../src/data/places.json' with { type: 'json' };

/**
 * Nơi không lái xe tới tận cửa (`board` trong dữ liệu): ma trận và đường vẽ tính tới chỗ lên thuyền, ghim hiển thị
 * giữ nguyên. `boatMin` là phút cộng thêm cho đoạn đi thuyền; mia.vn (2023): thuyền của khu nghỉ khoảng 8-10 phút.
 */
export const ROUTE_POINTS: Record<string, { lngLat: [number, number]; boatMin: number }> = Object.fromEntries(
  (places as { id: string; board?: { lngLat: number[] } }[]).flatMap((p) =>
    p.board ? [[p.id, { lngLat: p.board.lngLat as [number, number], boatMin: 10 }]] : [],
  ),
);
