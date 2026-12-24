# Những gì đã tự quyết trong đợt nâng cấp

Chủ dự án nhờ tự quyết nên ghi lại ở đây để xem và đổi nếu không ưng. Cái nào cũng đổi lại được.

| Đã quyết | Vì sao | Muốn đổi thì |
|---|---|---|
| Bản đồ mở ra nhìn thẳng, có nút 3D riêng | Nhìn nghiêng thì pin dồn cục và thấy cả Pleiku, Kon Tum | Đổi một hằng số trong phần camera |
| Ẩn chợ đêm và Bánh ướt Ba Tui | Nguồn nói chợ đêm đã dừng từ 4/2017; Ba Tui không có nguồn nào | Bỏ cờ `hidden` trong `places.json` |
| Thác Gia Long, Đỉnh Ma Thiên, K'Bin Camp, Cốm Camp ghi "Chưa xác minh", không vào lịch gợi ý | Thiếu nguồn hoặc vị trí chưa chắc | Có nguồn thì bỏ cờ `unverified` |
| Mộ Vua Voi, Cốm Camp không có pin | Chỉ biết vị trí gần đúng, ghim sai thì khách chạy nhầm đường | Có toạ độ đúng thì sửa `lngLat` |
| Giờ lái xe nhân thêm 20%, làm tròn lên 5 phút, ghi "ước tính" | Số gốc tính theo đường thông, hơi lạc quan | Đổi hệ số rồi chạy `npm run build:matrix` |
| Ngày 1 xuất phát 7:00 | Kịp tour voi 8:00 ở Yok Đôn | Chỉnh ngay trong Lịch trình |
| Giá để dạng khoảng thấp đến cao; chỗ ngủ không có giá chắc thì ghi gọi hỏi | Không đoán giá | Thêm giá kèm nguồn vào `guide.json` |
| Bỏ quán Đòn Gánh | Hai nguồn ghi hai địa chỉ khác nhau | Có địa chỉ đúng thì thêm lại |
| Lịch nhận qua link chỉ xem, bấm "Dùng lịch này" mới lưu | Không bao giờ ghi đè lịch của người nhận | Không nên đổi |
| Ai để lịch trống ở web cũ thì thấy lịch gợi ý | Web cũ tự lưu lịch trống cho mọi người từng mở | Không cần |
| Mọi ảnh đều có tên tác giả, kể cả ảnh nhỏ | Quy tắc trong CLAUDE.md | Không nên đổi |
| Hoa văn dải ngày là hình tự vẽ, không phải mẫu thật của buôn nào | Tránh dùng sai hoa văn Ê Đê, M'Nông | Đổi màu hoặc hình trong phần dải ngày |
| Site chạy được khi mất sóng, có công tắc tắt | Đường đi Yok Đôn, hồ Lắk có thể yếu sóng | `src/offline/switch.json` |
