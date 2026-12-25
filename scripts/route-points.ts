/**
 * Nơi không lái xe tới tận cửa: ma trận và đường vẽ tính tới `lngLat` ở đây, ghim hiển thị giữ nguyên.
 * `boatMin` là phút cộng thêm cho đoạn đi thuyền.
 */
export const ROUTE_POINTS: Record<string, { lngLat: [number, number]; boatMin: number; reason: string }> = Object.fromEntries(
  ['lak-tented-camp', 'y-lak-restaurant'].map((id) => [
    id,
    {
      // Bờ hồ phía thị trấn Liên Sơn (đường Âu Cơ), ước chừng chỗ đón thuyền.
      lngLat: [108.1785, 12.417] as [number, number],
      // mia.vn (2023): đi thuyền của khu nghỉ khoảng 8-10 phút.
      boatMin: 10,
      reason: 'Bên kia hồ Lắk, khách vào bằng thuyền của khu nghỉ; đường đất vòng qua quốc lộ 27 mất hơn nửa giờ.',
    },
  ]),
);
