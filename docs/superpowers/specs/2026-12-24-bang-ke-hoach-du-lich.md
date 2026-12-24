# Bản mô tả sản phẩm: Bảng kế hoạch du lịch Đắk Lắk

Ngày: 2026-12-24. Mở rộng bản thiết kế 2026-12-07. Chỗ nào hai bản khác nhau thì theo bản này. Các "Quy tắc cứng" trong CLAUDE.md vẫn giữ nguyên.

## 1. Chủ dự án muốn gì

Lời chủ dự án: trải nghiệm hiện tại chưa ưng, bản đồ nhìn hơi kì, chưa thật sự là dữ liệu tham khảo được khi đi du lịch. Muốn **một site duy nhất** chứa mọi thông tin cần quan tâm khi đi Đắk Lắk, đủ chức năng như **một bảng kế hoạch tương tác**, dùng tốt trên cả điện thoại và PC.

Người dùng thật: 2 người bạn 24–28 tuổi ở tỉnh khác, tới Buôn Ma Thuột (BMT) tháng 1/2027, 2 đến 3 ngày, có thể đi ô tô tự lái, thích thiên nhiên và văn hoá buôn làng.

Thước đo: hai người bạn chỉ cần mở site này là trả lời được: đi đâu, ngày nào làm gì, mấy giờ, đi đường nào, ăn gì, ngủ khu nào, tốn khoảng bao nhiêu, mang gì, đặt trước cái gì, cư xử ra sao, có sự cố thì gọi ai.

## 2. Vấn đề đã đo được ở bản hiện tại (24/12)

- Giả lập 390x844: 24 pin có 69 cặp chồng nhau dưới 30px; camera thấy tới Pleiku, Kon Tum.
- Giả lập 1440x900: 5 điểm nằm ngoài màn hình, gồm hồ Lắk và buôn Jun.
- Nhãn và icon pin nghiêng 45° (MapLibre ghi đè `transform` của phần tử marker, xem `src/map/map.css`).
- Màn đầu là nền kem trống khi bản đồ đang tải.
- Danh sách địa điểm chỉ hiện khi bản đồ hỏng. 11/24 điểm chưa có ảnh.
- Lịch trên điện thoại cao 1619px trong khung 549px; lịch không hiện gì lên bản đồ.
- Mở link chia sẻ ghi đè lịch đang lưu; hash còn trên URL nên tải lại là mất phần đã sửa (`initialPlan` trong `src/App.tsx`).
- `map.once('moveend')` không được gỡ khi đóng thẻ giữa lúc bay, bản đồ có thể tự xoay mãi (`src/map/MapView.tsx`).
- Đếm lỗi tile cộng dồn cả phiên, đủ 4 là bỏ hẳn bản đồ, không thử lại.
- Nút Back của Android thoát trang thay vì đóng lớp đang mở.
- Không có thẻ Open Graph nên gửi link không có ảnh xem trước. `index.html` có hai thẻ description.

## 3. Cấu trúc site

Bốn khu, cùng một dữ liệu chuyến đi:

1. **Khám phá**: bản đồ và thẻ ảnh đi cùng nhau.
2. **Lịch trình**: bảng kế hoạch theo ngày, gắn với bản đồ.
3. **Cẩm nang**: thông tin cần biết, gồm cả phần văn hoá đang có.
4. **Chuẩn bị**: ngày đi, thời tiết, việc cần đặt trước, đồ mang theo, chi phí.

Điện thoại: thanh 4 tab ở đáy, luôn thấy đủ cả 4 ở bề rộng 360px. PC (từ 900px): bản đồ luôn hiện, khu đang chọn nằm cạnh bản đồ; Lịch trình có thể mở rộng để thấy các ngày cạnh nhau.

URL phản ánh khu và điểm đang mở (`#/lich-trinh`, `#/kham-pha/ho-lak`), Back đóng lớp trên cùng. Link chia sẻ cũ `#p=...` vẫn phải mở được.

## 4. Yêu cầu theo mức ưu tiên

### P0: phải có
- **Sửa hết lỗi ở mục 2.**
- **Khám phá**: thẻ ảnh có tên, loại, thời gian lái từ BMT, thời gian chơi; tìm theo tên (không phân biệt dấu); lọc theo loại; bấm thẻ thì bản đồ tới điểm đó và ngược lại. Pin gần nhau gom cụm hoặc tách ra để bấm được. Camera mặc định ôm vừa các điểm hạng `goi-y`.
- **Trang chi tiết điểm**: ảnh, vì sao nên đi, mẹo, lưu ý tháng 1, đường đi; thêm vào buổi tự chọn, đổi buổi, bỏ khỏi lịch ngay tại đây.
- **Lịch trình**: giờ dự kiến từng điểm (tính từ giờ bắt đầu buổi, cộng lái xe và thời gian chơi), mỗi ngày một màu, pin đánh số theo thứ tự, nối đường trên bản đồ; hoàn tác khi xoá, chuyển hoặc thay lịch; xem gọn từng ngày trên điện thoại. Lần đầu mở hiện lịch gợi ý ở dạng xem thử, chỉ lưu khi người dùng nhận.
- **Mở link chia sẻ**: hiện "lịch được gửi cho bạn", cho chọn dùng lịch này hoặc giữ lịch của mình. Không bao giờ tự ghi đè.
- **Cẩm nang**: tới BMT bằng gì, đi lại trong vùng, nên ngủ khu nào, món nên thử, thời tiết tháng 1, văn hoá và ứng xử, số khẩn cấp (113, 114, 115). Mỗi mục có nguồn và ngày xác minh.

### P1: nên có trong đêm nay
- **Chuẩn bị**: chọn ngày đi và số người; danh sách đồ mang và việc cần đặt trước, tick được, tự gợi ý theo điểm trong lịch (Yok Đôn: đặt tour trước).
- **Thời tiết**: Open-Meteo (không cần key), chỉ hiện dự báo khi ngày đi trong tầm dự báo; ngoài tầm thì hiện mô tả khí hậu tháng 1 có nguồn. Lỗi mạng thì ẩn gọn.
- **Chi phí**: bảng ước tính người dùng tự nhập và sửa, chia theo số người. Chỉ điền sẵn con số có nguồn; ô còn lại để trống, không đoán.
- **Hoạt động riêng**: thêm mục tự đặt (nhận phòng, ăn sáng) và ghi chú vào buổi.
- **Chia sẻ đẹp**: ảnh xem trước khi gửi link; bản in hoặc lưu PDF lịch trình gọn một ngày một khối.

### P2: chỉ làm khi còn token, không thì ghi vào docs/cai-tien-tiep.md
- Dùng được khi mất sóng (PWA).
- Phương án trời mưa.
- "Hôm nay": xem nhanh lịch đúng ngày trong chuyến đi.

### Không làm
- Tài khoản, backend, hai người sửa cùng lúc (cần máy chủ). Hai bạn trao đổi bằng link chia sẻ.
- Đặt phòng, thanh toán.

## 5. Dữ liệu

- Giá, giờ mở cửa, quán còn bán: có nguồn và `verifiedAt`, không có thì bỏ trống và nói rõ "hỏi lại trước khi đi".
- Điểm chưa xác minh được là còn hoạt động (hiện gồm `banh-uot-ba-tui`, `cho-dem-bmt`, `kbin-camp`, `antenna-glamping`) không nằm trong lịch gợi ý; trên thẻ ghi "chưa xác minh".
- Ảnh chỉ từ giấy phép mở, có credit. Không có ảnh thì thẻ dùng hình thay thế có chủ ý, không để ô trống.
- Điều cần người địa phương trả lời ghi vào `docs/research/owner-review.md`.

## 6. Hướng thiết kế

Giữ tinh thần đất đỏ bazan và xanh cà phê vì đúng vùng đất, nhưng bản hiện tại kem phủ kín nên nhạt và giống mẫu có sẵn. Hướng mới: ảnh và địa hình là nhân vật chính; nền sáng trung tính hơn, đỏ bazan và xanh cà phê dùng có chủ đích; bản đồ có màu theo độ cao để nhìn ra cao nguyên, rừng khộp, hồ. Bỏ emoji làm icon chính, dùng bộ icon SVG thống nhất. Hoạ tiết thổ cẩm chỉ dùng ở một chỗ đáng nhớ.

Sàn chất lượng: chữ thường tối thiểu 14px (credit ảnh 12px), vùng chạm tối thiểu 44px, tương phản đạt WCAG AA, dùng được bằng bàn phím, tôn trọng `prefers-reduced-motion`, không tràn ngang từ 360px tới 1920px.

## 7. Kỹ thuật

- Giữ Vite, React, TypeScript, MapLibre, Vitest. Không viết lại phần logic đang chạy tốt (`src/lib`).
- Lịch đang lưu của người dùng (`dl-plan-v1`) và link cũ phải đọc được; đổi định dạng thì có bước chuyển và có test.
- Thấy nội dung dùng được (thẻ ảnh, khung giao diện) trước khi bản đồ tải xong. Bản đồ hỏng thì phần còn lại vẫn dùng bình thường và có nút thử lại.
- Mỗi việc: test trước, code, chạy test và build, commit trên nhánh `nang-cap-trai-nghiem`. Không commit vào `main`.

## 8. Nghiệm thu

- Toàn bộ test và build xanh.
- Ảnh chụp 360x800, 390x844, 768x1024, 1440x900 không tràn, không chồng, không nhãn nghiêng.
- Hai điểm bất kỳ hạng `goi-y` đều bấm được ở góc nhìn mặc định hoặc sau một lần bấm vào cụm.
- Một agent đóng vai người bạn ở tỉnh khác trả lời được các câu hỏi ở mục 1 chỉ bằng site.
- Kiểm tra trên điện thoại thật: chủ dự án làm, vì đội chỉ giả lập được.
