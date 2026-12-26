import type { DayLength, Plan } from './itinerary';

// Từ spec §5.5, xếp lại theo dữ liệu đã xác minh và đối chiếu 15 lịch của khách đi thật (26/12/2026): ngày 1 đi hướng
// Buôn Đôn, ngày 2 đi hồ Lắk. Bản 2 và 2,5 ngày ghép luôn Dray Nur vào chiều ngày 2; bản 3 ngày để thác sang ngày 3
// cho đỡ lái. Chỉ dùng điểm đã xác minh và rõ vị trí. Buổi trưa là quán ngay trên đường, có giờ mở; quán ở Buôn Đôn
// và hồ Lắk mới có một nguồn nên site ghi rõ cho người đọc. Không xếp sẵn chỗ phải gọi hẹn thuyền mới tới được
// (Y Lak bên kia hồ). Buôn Jun là bến thuyền của hồ Lắk nên không cần thành một điểm riêng.
const days12: Plan['slots'] = {
  '1-sang': ['yok-don-voi'],
  '1-trua': ['nha-hang-san-si'],
  '1-chieu': ['cau-treo-buon-don'],
  '1-toi': ['ca-te-quan'],
  '2-sang': ['da-voi-me', 'ho-lak'],
  '2-trua': ['lak-leo'],
  '2-chieu': ['dray-nur', 'serepok-essence'],
  '2-toi': ['arul-coffee'],
};

const make = (days: DayLength, extra: Plan['slots'], notes: Plan['notes'] = {}): Plan => ({
  v: 2,
  days,
  slots: { ...days12, ...extra },
  unscheduled: [],
  custom: {},
  notes,
  // Tour voi Yok Đôn buổi sáng bắt đầu 8:00.
  dayStart: { 1: 420 },
});

export const DEFAULT_PLANS: Record<DayLength, Plan> = {
  2: make(2, {}),
  2.5: make(2.5, { '3-sang': ['bao-tang-the-gioi-ca-phe', 'ako-dhong'], '3-trua': ['mnga-tang-bi'] }),
  3: make(
    3,
    {
      '2-chieu': ['ako-dhong', 'dohoho-cafe'],
      '3-sang': ['bao-tang-the-gioi-ca-phe', 'bao-tang-dak-lak'],
      '3-trua': ['mnga-tang-bi'],
      '3-chieu': ['dray-nur', 'serepok-essence'],
      '3-toi': ['bun-do-thu'],
    },
    { 'bao-tang-dak-lak': 'Bảo tàng nghỉ thứ Hai: nếu trúng thứ Hai thì đổi buổi này sang ngày khác.' },
  ),
};
