# Đắk Lắk Travel Map

Web tĩnh, mobile-first, tiếng Việt: bản đồ 3D vùng Buôn Ma Thuột để 2 người bạn xem trước chuyến đi tháng 1/2027, đọc về văn hoá và tự xếp lịch trình 2 / 2,5 / 3 ngày.

## Đọc trước khi làm
1. `docs/superpowers/specs/2026-12-07-daklak-travel-map-design.md`: bản thiết kế (nguồn sự thật).
2. `docs/superpowers/plans/2026-12-07-daklak-travel-map.md`: kế hoạch 11 task, làm theo thứ tự.
3. `docs/research/places-research.md`: danh sách địa điểm thô, phải xác minh.

## Quy tắc cứng
- Giao diện tiếng Việt có dấu. Mobile-first (375px).
- Không backend, không API key lúc chạy.
- Ảnh: chỉ giấy phép mở (Wikimedia Commons…) hoặc ảnh của chủ dự án, luôn hiện credit. Không lấy ảnh blog/báo/TikTok/Facebook.
- Viết mô tả bằng lời riêng, không chép nguồn.
- Giá vé, giờ mở cửa, quán còn mở: phải có nguồn và `verifiedAt`; không xác minh được thì bỏ trường, không đoán.
- Không quảng bá cưỡi voi.
- Mỗi task: test trước (Vitest), code, chạy test, commit.

## Lệnh
- `npm run dev`, `npm run build`, `npx vitest run`, `npm run build:matrix` (tính lại thời gian lái xe qua OSRM).

## Khi cần hỏi chủ dự án
Chủ dự án là người địa phương ở Đắk Lắk. Ghi câu hỏi và các điểm chưa xác minh vào `docs/research/owner-review.md` rồi làm tiếp, đừng dừng cả dự án để chờ.

## Lưu ý Windows
- Chạy lệnh từ đường dẫn ổ đĩa CHỮ HOA (`cd 'E:/Daklak_Travel/daklak-travel-map'`). Nếu cwd là `e:\...` (chữ thường), Vitest nạp trùng module và báo lỗi "Cannot read properties of undefined (reading 'config')".
