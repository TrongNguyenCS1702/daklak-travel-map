# Việc cải tiến tiếp

Ghi ngày 25/12/2026, sau đợt nâng cấp trên nhánh `nang-cap-trai-nghiem`. Đây là những chỗ đã biết là chưa tối ưu nhưng chưa làm. Xếp theo mức đáng làm trước.

## Nên làm trước chuyến đi (tháng 1/2027)

1. **Thử trên điện thoại thật.** Từ trước tới giờ chỉ thử bằng trình duyệt giả lập. Cần thử: kéo thả bằng ngón tay, xoay ngang, máy có tai thỏ, Safari trên iPhone (in lịch, mở khi mất sóng).
2. **Kiểm tra link sau khi đưa lên web.** Gửi link vào Zalo và Facebook xem có hiện ảnh và tiêu đề không. Phần này chỉ kiểm được khi bản mới đã lên web.
3. **Xác minh lại giá, giờ mở cửa và chỗ ngủ gần ngày đi.** Mỗi thông tin đều có ngày kiểm tra. Điểm nào ghi "Chưa xác minh" thì gọi hỏi trước.
4. **Thêm ảnh cho 16 điểm chưa có ảnh.** Không tìm được ảnh có giấy phép mở. Nhanh nhất là dùng ảnh tự chụp: Hồ Ea Kao, Bảo tàng Thế giới Cà phê, Cà Te Quán, Antenna Glamping, Cốm Camp, K'Bin Camp, Lak Tented Camp, Đỉnh Ma Thiên, Đỉnh Chư Yang Lak, Bún đỏ Thu, Bánh ướt chồng đĩa Ban Mê, Bún giò chìa cô Cúc, Gà nướng cơm lam Lĩnh, Soul Coffee, Arul House, Aeroco Coffee Farm.

## Trải nghiệm

5. **Hoàn tác mất khi tải lại trang.** Lịch vẫn còn, nhưng không bấm "Hoàn tác" về bước trước khi tải lại được.
6. **Kéo điểm sang ngày khác thì màn hình vẫn ở ngày cũ.** Nên có nút nhảy tới ngày vừa thả.
7. **Link chia sẻ khá dài.** Lịch nằm hết trong link vì site không có máy chủ. Muốn link ngắn thì phải có chỗ lưu.
8. **Hai người sửa cùng một lịch theo thời gian thực.** Cần máy chủ, ví dụ Firebase hoặc Supabase, và phải tính lại chuyện riêng tư. Hiện tại gửi link qua lại.
9. **Số giờ trống của buổi sáng không đổi theo giờ xuất phát.** Xuất phát muộn thì buổi sáng vẫn tính đủ 4 giờ.
10. **Cỡ chữ đang đặt theo px.** Người chỉnh cỡ chữ mặc định của trình duyệt lớn hơn sẽ không thấy chữ to lên. Phóng to trang thì vẫn được. Đổi sang rem; kèm theo sửa ô "Ngày đi" bị cắt mất năm khi phóng trang 200%.
11. **Tên điểm đè lên chữ "Buôn Ma Thuột" trên bản đồ** ở vài mức phóng.
- **Bàn phím không nhảy được theo ngày ở Lịch trình.** Cần khoảng 45 lần Tab mới tới một điểm ở ngày 3; thêm lối nhảy tới từng ngày.

## Kỹ thuật

12. **Lần mở đầu tải thêm khoảng 600 KB** (chạy ngầm, sau khi màn đầu đã hiện) để dùng được khi mất sóng. Máy bật tiết kiệm dữ liệu thì bỏ phần ảnh, riêng iPhone không báo chế độ này.
13. **Thay ảnh thì phải đổi tên file.** Máy đã lưu ảnh cũ sẽ còn hiện ảnh cũ nếu tên giữ nguyên.
14. **Tắt phần chạy khi mất sóng nếu gặp trục trặc:** đổi `src/offline/switch.json` thành `{"off": true}`, commit rồi đưa lên web. Máy đã cài sẽ tự gỡ.
15. **Bản đồ nền cần mạng.** Khi mất sóng vẫn xem được lịch, cẩm nang và chi tiết điểm, còn bản đồ thì chỉ hiện phần trình duyệt còn giữ.
16. **Ba lỗi hiếm còn lại từ lần soát cuối.** (a) Máy đầy bộ nhớ, đang sửa lịch rồi mở một link lịch khác trong cùng tab và bấm "Giữ lịch của mình" thì mất phần chưa lưu được (`usePlanSession.ts`). (b) Sửa cùng một ô giá ở hai tab thì ô ở tab cũ còn hiện số cũ, tổng tiền vẫn đúng (`BudgetRowItem.tsx`). (c) Bấm "Hoàn tác" rồi chạm ngay vào ô nhập trong tích tắc thì có thể bị mất con trỏ (`focusSoon.ts`).
