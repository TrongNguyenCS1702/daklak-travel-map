# Kiểm UX: lên kế hoạch và dùng khi đang đi (26/12/2026)

## Cách kiểm và giới hạn
- Bản `dist/`, Edge không giao diện. Lan: 390x844, chạm. Huy: 1440x900.
- Bản đồ không vẽ xong trong máy kiểm ("Đang vẽ bản đồ…" sau 25 giây). Không đánh giá được bản đồ, ghim, gom cụm.
- Chưa thử ngoại tuyến, chưa thử trên điện thoại thật, chưa gọi thử số nào.
- Ảnh và script: `C:/Users/trong/AppData/Local/Temp/claude/s/089942123278/scratchpad/ux2/` (thư mục tạm, có thể bị xoá).
- Ký hiệu: **[thấy]** = chạy và xem trên màn hình. **[mã]** = đọc mã nguồn. **[đoán]** = suy luận.

## Bảng nhiệm vụ
| # | Nhiệm vụ | Chạm | Kết quả | Vướng ở đâu |
|---|---|---|---|---|
| 1 | Có lịch 2,5 ngày đã lưu | 2 (Lịch trình, Dùng lịch này) | Đạt [thấy] | Không vướng. 2,5 ngày chọn sẵn. |
| 2 | Cà phê sang ngày 1 chiều, bỏ Dray Nur | 7 (4 + 3) | Đạt [thấy] | Điện thoại chỉ hiện một ngày, phải tự biết điểm nằm ngày nào. Nút "=" trông như tay kéo, thật ra mở menu. Có Hoàn tác. |
| 3 | Lấp buổi chiều ngày 2 | không có đường trực tiếp | **Không đạt** [thấy] | Ô trống chỉ có "Thêm quán ăn hoặc việc riêng". Phải sang Khám phá, mở từng điểm, bấm "+", xem ô nào xám. Thẻ chỉ ghi giờ lái từ Buôn Ma Thuột. |
| 4 | Ăn trưa khi ở hồ Lắk | 2 + cuộn khoảng 3 màn | **Đạt một phần** [thấy] | "Ăn gì gần đây" mở đầu mục "Ăn gì" toàn quán trong phố. Quán hồ Lắk ở tận "Ăn trưa trên đường", cách đỉnh màn khoảng 2.500px. |
| 5 | Mưa hoặc đóng cửa | không có | **Không đạt** [thấy] | Có báo "Nghỉ thứ Hai, đổi ngày" (tốt). Không nút đổi. Không báo quá giờ đóng cửa. Không có gì cho mưa. |
| 6 | Sắp lại cho gần | tự làm, mỗi lần "Lên/Xuống" một bậc | **Không đạt** [thấy] | Xếp vòng vèo chỉ báo "quá 4 giờ 20", không gợi ý thứ tự. |
| 7 | Lái bao lâu, tốn bao nhiêu | cộng tay | **Không đạt** [thấy] | Chỉ có giờ lái từng chặng. Chi phí 1 lần chạm "Thêm các khoản theo lịch" nhưng tổng không có thuê xe, xăng. |
| 8 | Gửi và gộp ý | gửi: 1 | Gửi đạt, **gộp không đạt** [thấy] | Người nhận chỉ "Dùng lịch này" hoặc "Giữ lịch của mình". Không thấy khác nhau chỗ nào. Link 330 ký tự. |
| 9 | Ngày 2, 14:00: đi đâu tiếp, chỉ đường, gọi | khoảng 4 + cuộn | **Đạt một phần** [thấy, giả giờ 17/1] | Mở web ra Khám phá. Vào Lịch trình vẫn đứng ở Ngày 1. Không có "tiếp theo". |
| 10 | Giá tour voi và số đặt | 2 + cuộn | **Đạt một phần** [thấy] | Giá rõ. Số 0961 382 323 ở trang chi tiết là chữ thường, không bấm gọi được. Trang Chuẩn bị thì bấm được. |
| 11 | Lọc miễn phí / gần / buổi tối | không có | **Không đạt** [thấy] | Chỉ lọc theo loại. Gõ "mien phi", "toi" ra "Không có điểm nào tên…". |
| 12 | 60 điểm | | **Chưa rõ** [đoán] | 29 điểm trên điện thoại đã cao 8.436px (khoảng 14 màn) [thấy]. 60 điểm sẽ khoảng 29 màn, không sắp theo gần, không nhóm khu. |

## Vấn đề, xếp theo mức hại

### Nặng
1. **Không cảnh báo giờ đóng cửa trong ngày.**
   - Bằng chứng [thấy]: Bảo tàng Đắk Lắk xếp 18:50–20:20, không cảnh báo (`huy-23-dongcua.png`). Bảo tàng đóng 17:00, cuối tuần 16:00.
   - [mã] `closedVisits` chỉ xét thứ trong tuần.
   - Sửa: thêm trường giờ mở dạng số (nhiều khoảng, theo thứ). So với giờ đến và rời, ghi "Đến 18:50 nhưng đóng 17:00" ngay dưới mục.
2. **Từ lịch không thêm được điểm vào chỗ trống.**
   - Bằng chứng [thấy]: chiều ngày 2 sau khi bỏ Dray Nur chỉ còn "trống" và "Thêm quán ăn hoặc việc riêng" (`lan-08-bo.png`).
   - Sửa: nút "Gợi ý cho buổi này". Liệt kê 5 điểm chưa xếp, vừa giờ, còn mở, kèm "+x phút lái" tính từ `driveMatrix` giữa điểm trước và sau. Một chạm để thêm.
3. **Không có chế độ đang đi.**
   - Bằng chứng [thấy]: giả ngày 17/1 14:00, Lịch trình vẫn mở Ngày 1 (`lan-15-lich-ngay2.png`).
   - [mã] Nút "Mở Google Maps ngày N" luôn đặt điểm đi và về ở Buôn Ma Thuột, không đi từ chỗ đang đứng.
   - Sửa: nếu hôm nay nằm trong chuyến thì mở đúng ngày. Thẻ "Tiếp theo" trên cùng: tên, giờ, "Chỉ đường" (chỉ có đích), "Gọi".
4. **"Ăn gì gần đây" không gần.**
   - Bằng chứng [thấy]: bấm từ ngày ở hồ Lắk, thấy bún đỏ, bánh ướt trong phố (`lan-24-angi.png`).
   - [mã] Pai R'Lăm và Lak Resort có trong `guide.json` nhưng không phải điểm, không lên bản đồ, không thêm vào lịch được.
   - Sửa: đưa quán ăn trưa hồ Lắk, Buôn Đôn vào `places.json` (toạ độ lấy từ OSM). Liên kết mở danh sách quán xếp theo giờ lái từ điểm cuối buổi sáng.
5. **Không gộp được hai lịch.**
   - Bằng chứng [thấy]: chỉ hai nút thay hoặc giữ (`huy-16-nhanlink.png`).
   - Sửa: màn so sánh "Bạn kia thêm / bỏ / chuyển", tích từng dòng rồi "Gộp". Điểm thêm mà hết chỗ thì vào "Chưa xếp".

### Vừa
6. **Không lọc được theo nhu cầu.** [thấy] Sửa: chip "Miễn phí", "Dưới 20 phút", "Buổi tối", "Trong nhà". `bestSlot` và giờ lái đã có; cần thêm trường miễn phí và trong nhà. Không biết giá thì không gắn "Miễn phí".
7. **Không sắp lại cho gần.** [thấy] Sửa: nút "Sắp cho gần" khi ngày có từ 3 điểm. Thử mọi hoán vị (tối đa 8 điểm), giữ điểm có giờ cố định, hiện "bớt x phút lái", áp dụng được và hoàn tác được.
8. **Không có tổng lái mỗi ngày; chi phí thiếu đi lại.** [thấy] Sửa: dòng "Lái 3 giờ 15 · khoảng x km" đầu mỗi ngày. Trong chi phí hỏi một lần "Đi bằng gì?" (ô tô thuê, xe máy, taxi) rồi tự thêm khoản theo số ngày, ghi rõ là tham khảo.
9. **Số điện thoại trong mẹo không bấm gọi được.** [thấy] Sửa: thêm trường `phone` cho Yok Đôn, hoặc dùng lại bộ nhận số của Cẩm nang (`ui/guide/phones.tsx`) cho mẹo và vé.
10. **Đóng cửa và mưa: báo nhưng không giúp đổi.** [thấy] Sửa: cạnh cảnh báo thêm "Chuyển sang ngày khác" và "Đổi chỗ tương tự" (cùng gợi ý ở mục 2). Thêm lọc "Trong nhà". Tháng 1 ít mưa nên ưu tiên thấp hơn đóng cửa.

### Nhẹ
11. Tìm "mien phi" trả lời "Không có điểm nào tên". Sửa: thêm gợi ý chip lọc khi không có kết quả.
12. Chuyển điểm xong báo đỏ "quá 5 phút". Sửa: dưới 15 phút chỉ ghi chữ thường "sát giờ". [đoán về mức khó chịu]
13. 60 điểm: thẻ ảnh lớn một cột sẽ rất dài. Sửa: kiểu danh sách gọn (ảnh nhỏ), nhóm theo khu, sắp theo gần. [đoán]

## Tính năng đáng học
Nguồn là kết quả tìm kiếm ngày 26/12, phần lớn là trang quảng bá. Chưa tự dùng thử.

| Sản phẩm | Tính năng | Giải nhiệm vụ | Cách làm tĩnh |
|---|---|---|---|
| [Wanderlog](https://wanderlog.com/travel-maps) | Sắp tuyến tối ưu trong ngày | 6 | Thử hoán vị trên `driveMatrix` |
| [Wanderlog](https://wanderlog.com/road-trip-planner) | Giờ và quãng đường giữa các điểm, tổng ngày | 7 | Cộng các chặng; thêm km vào ma trận |
| [Roadtrippers](https://support.roadtrippers.com/hc/en-us/articles/201068495) | Tìm theo loại quanh tuyến, "+" để thêm | 3, 4 | "+x phút vòng thêm" từ ma trận |
| [Google Ask Maps](https://blog.google/products-and-platforms/products/maps/ask-maps-holiday-travel-features-2026/) | Lịch theo ngày, ghim đánh số, biết nơi đang mở | 5, 9 | Dữ liệu giờ mở sẵn trong web, so với đồng hồ máy |
| [Mindtrip](https://mindtrip.ai/what-mindtrip-does) | Nhiều người góp ý, thích, thêm ý | 8 | Không có máy chủ: trao đổi link, so sánh rồi gộp |
| [Polarsteps](https://www.polarsteps.com/summer-release) | Kế hoạch đi cùng trong chuyến | 9 | Màn "Hôm nay" theo ngày đi đã chọn |
| [Tripadvisor](https://www.tripadvisor.co.uk/AIAssistant) | Lịch theo ngày sửa được, chia sẻ | 8 | Đã có |

Không xác nhận được cách Google Maps cho bình chọn trong danh sách chung.

## 10 đề xuất, theo lợi ích trên công sức
| # | Đề xuất | Lợi | Công |
|---|---|---|---|
| 1 | Đang trong chuyến: mở đúng ngày, thẻ "Tiếp theo" có Chỉ đường và Gọi | Cao | Nhỏ |
| 2 | Cảnh báo ngoài giờ mở cửa | Cao | Nhỏ đến vừa |
| 3 | "Gợi ý cho buổi này" kèm phút lái thêm | Cao | Vừa |
| 4 | Số điện thoại bấm gọi được ở trang chi tiết | Vừa | Rất nhỏ |
| 5 | Quán ăn trưa hồ Lắk, Buôn Đôn thành điểm; "Ăn gì gần đây" lọc theo khu | Cao | Vừa (cần toạ độ) |
| 6 | Tổng giờ lái mỗi ngày | Vừa | Nhỏ |
| 7 | Chip lọc: miễn phí, gần, buổi tối, trong nhà | Vừa | Vừa |
| 8 | Nút "Sắp cho gần" | Vừa | Vừa |
| 9 | So sánh và gộp lịch nhận được | Cao khi đi hai người | Vừa đến lớn |
| 10 | Danh sách gọn, nhóm theo khu (trước khi lên 60 điểm) | Vừa | Vừa |
