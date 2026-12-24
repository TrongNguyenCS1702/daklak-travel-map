import type { DayLength, Plan } from './itinerary';

// Từ spec §5.5, xếp lại theo dữ liệu đã xác minh: ngày 1 đi hướng Buôn Đôn, ngày 2 vòng hồ Lắk rồi
// Dray Nur, ngày 3 ở quanh thành phố. Chỉ dùng điểm đã xác minh và rõ vị trí.
const days12: Plan['slots'] = {
  '1-sang': ['yok-don-voi'],
  '1-chieu': ['cau-treo-buon-don'],
  '1-toi': ['ca-te-quan'],
  '2-sang': ['ho-lak', 'buon-jun'],
  '2-chieu': ['dray-nur'],
  '2-toi': ['arul-coffee'],
};

const make = (days: DayLength, extra: Plan['slots'], notes: Plan['notes'] = {}): Plan => ({
  v: 2,
  days,
  slots: { ...days12, ...extra },
  unscheduled: [],
  custom: {},
  notes: { 'yok-don-voi': 'Tour sáng bắt đầu 8:00: đặt trước và rời phố khoảng 7:00.', ...notes },
});

export const DEFAULT_PLANS: Record<DayLength, Plan> = {
  2: make(2, {}),
  2.5: make(2.5, { '3-sang': ['bao-tang-the-gioi-ca-phe', 'ako-dhong'] }),
  3: make(
    3,
    {
      '3-sang': ['ako-dhong', 'bao-tang-dak-lak'],
      '3-chieu': ['bao-tang-the-gioi-ca-phe', 'ho-ea-kao'],
      '3-toi': ['bun-do-thu'],
    },
    { 'bao-tang-dak-lak': 'Bảo tàng nghỉ thứ Hai: nếu trúng thứ Hai thì đổi buổi này sang ngày khác.' },
  ),
};
