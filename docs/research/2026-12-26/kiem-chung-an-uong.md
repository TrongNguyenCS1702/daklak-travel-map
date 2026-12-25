# Kiểm chứng ăn uống (25/12/2026)

`an-uong.json` đã sửa theo bảng này. Kết quả: 19 quán mới (bỏ 2, thêm 3, tính cả phần bổ sung cuối file), 10 quán cũ, 7 đặc sản (bỏ 1). Mọi quán mới đều có `lngLat`.

`checked: true` nghĩa là đã đối chiếu nguồn, không có nghĩa là đã gọi điện hay chắc còn mở.

## Bảng

| Mục | Dữ kiện | Kết luận | Lý do |
|---|---|---|---|
| Nem nướng Thanh Trầm | cả mục | bo | Vexere không hề nhắc quán này (nguồn ghi sai). Đánh giá Wanderlog mới nhất 01/2024, mia.vn sửa lần cuối 07/2024: không có dấu hiệu 2025–2026 |
| Nem nướng Thanh Loan | cả mục | sua (thêm) | Thay Thanh Trầm. Vexere 13/01/2026, toạ độ OSM đúng điểm. mot-nguon, không giá, không SĐT |
| Cơm chay Giác Đức | cả mục | bo | Nguồn thứ hai (daklakreview) là trang tổng hợp máy tạo; Wanderlog không có đánh giá ghi ngày. Địa chỉ lệch: 202–204 Nguyễn Thị Minh Khai (Google) hay 169–171 Y Jút (mia, mytour, ghim OSM). **Vì thế web hiện không có quán chay** |
| Bún đỏ Cô Thúy | cả mục | sua (thêm) | Lựa chọn ăn khuya, 17:00–00:00, Vexere 01/2026, mot-nguon |
| Phở khô 99 | giá 30–45k | bo | Số từ mia.vn 2023, quá cũ |
| Phở khô 99 | giờ | sua | 05:30–10:00 (Vexere ghi tới 10:30) |
| Phở khô 99, Bún đỏ Hồng, Cô Liên, Bà Mô, Dí Ơi 2 | địa chỉ | dung | Khớp Vexere 01/2026 |
| Bún đỏ Hồng, Cô Liên, Bà Mô, Dí Ơi 2 | giờ | dung | Khớp Vexere; một nguồn |
| Bà Mô, Cô Liên, Dí Ơi 2 | toạ độ | sua | Thêm toạ độ mức `duong` (OSM). Số nhà OSM trên Lý Thường Kiệt không nhất quán nên ghim Bà Mô chỉ để định hướng |
| M'Nga Tăng Bi, Lê Na | còn mở, địa chỉ | dung | Vexere 01/2026 và Báo Lâm Đồng 27/11/2025 |
| Cá lăng Phương Dung | địa chỉ, SĐT | dung | Vietravel 11/11/2026 và Google (qua Wanderlog) |
| Cá lăng Phương Dung | giá nồi | yeu | Là khoảng giá chung của món, đã ghi rõ trong tips; không đặt priceFrom |
| House Of Lens | giá 35–70k | bo | hello5 ghi 35–70k, mia.vn 2023 ghi 20–50k |
| House Of Lens | certainty | sua | chac → mot-nguon |
| Amour | giờ | sua | 10:00–22:00 (Google); Vexere ghi 06:30. Bỏ bữa sáng, bỏ câu "giá cao hơn mặt bằng" (không thấy nguồn) |
| Amour | địa chỉ, SĐT | dung | 75A (Google; Vexere ghi 75) |
| Y Lak | giờ 06:30–22:00 | yeu | Chỉ một bài 29/12/2025 |
| Y Lak | toạ độ | sua | Đúng điểm nhà hàng trên OSM |
| Y Lak | SĐT | yeu | +84 262 625 5552 chỉ thấy trên trang đặt phòng; ghi ở tips, không đặt `phone` |
| Pai R'lăm | địa chỉ, toạ độ | dung / sua | 30 Y Jút có ghim OSM đúng tên; bỏ `duong` |
| Pai R'lăm | cồng chiêng | yeu | Một bài; chuyển xuống tips |
| Thái Trí | địa chỉ, giờ | yeu | Một bài, không tìm được nguồn thứ hai |
| Lắk Leo | toạ độ | sua | Ghim cũ là ghim của Lak Tented Camp; đổi sang đường Âu Cơ, mức `duong` |
| Lắk Leo | giờ, giá món | yeu | Một bài |
| Sơn Phượng | SĐT, giờ | yeu | Tripi 06/2025; Toplist ghi trùng (có thể chép nhau) |
| Sàn Si | còn hoạt động | dung | Saigon Star Travel (sửa 11/2025) và tripi cùng nhắc |
| Sàn Si | SĐT, giờ | yeu | Chỉ tripi 06/2025 |
| Bún chìa cô Cúc | SĐT 0945 934 779 | dung | Google gắn đúng quán; số Phở Cô Cúc cạnh đó cũng vậy. Phở Chị Ba dùng số khác (0262 3843 622), nên nghi trùng là do bài blog sai. Bỏ `phoneNote` |
| Gà nướng Lĩnh | SĐT, giờ | dung | Google, đánh giá 11/2026 |
| Cà Te | giờ | sua | 10:30–21:30, có `hoursNote` |
| Bánh ướt Ban Mê | giờ | sua | 09:30–20:45 (Google), Vexere ghi 08:00–21:00 |
| Bún đỏ Thu | giờ | sua | 06:00–22:30 (Google), Vexere ghi 23:30; chi nhánh 05 Lê Hồng Phong và SĐT đúng |
| Arul House | giờ 06:30–22:00 | dung | Vexere 01/2026 và Google cùng ghi 22:00; `hoursNote` khuyên tới trước 21:30 |
| Soul Coffee | giờ, SĐT | dung | Google, đánh giá 2026 |
| Làng cà phê | giờ | sua | 07:00–22:00; SĐT đúng |
| Bảo tàng Cà phê | giờ, SĐT | sua | Trang chính thức: 07:00–18:00, 0899 355 368. Bỏ câu lệch giờ |
| Aeroco | còn mở | dung | Danh sách Wanderlog cập nhật 10/2026 |
| Arul, Soul, Làng cà phê, House Of Lens | priceFrom/To | bo | Đều từ hello5: bài của một quán cà phê cạnh tranh, giá tròn "tham khảo", không dựa thực đơn. Số gốc nếu muốn khôi phục: Arul 50–120k, Soul 40–80k, Làng 30–100k |
| Cà phê rang xay | giá, chỗ mua | dung | Vietravel 11/2026 |
| Mật ong | giá, chỗ mua | dung | Vietravel 11/2026 |
| Mật ong | cách chọn theo màu | bo | Nguồn 2024 |
| Bò một nắng | giá, Vang Danh | dung | Trang cửa hàng (sửa 12/2026) |
| Bò một nắng | Bập Bùng 510 Lê Duẩn | bo | Không có nguồn 2025–2026 |
| Măng khô, thổ cẩm, rượu cần | giá, chỗ mua | dung | Vietravel 11/2026, một nguồn |
| Mắc ca | giá, chỗ mua cũ | bo | Nguồn 07/2024; thay chỗ mua theo Vexere 01/2026 |
| Bột ca cao | cả mục | bo | Chỉ nguồn 07/2024 |
| Rượu cần, bò, cà phê, măng, mắc ca | lên máy bay | sua | Theo trang hành lý Vietnam Airlines. Mật ong: trang này không nói rõ, để trống. Hãng khác chưa kiểm |

## Bữa trưa hồ Lắk và Buôn Đôn

Không quán nào được xác nhận chắc. Web nên ghi "gọi trước / hỏi chỗ nghỉ".

- Hồ Lắk: Y Lak là lựa chọn chắc nhất về tồn tại (OSM, trang đặt phòng). Pai R'lăm có ghim OSM. Thái Trí và Lắk Leo chỉ có một bài. Cả bốn không có SĐT quán.
- Buôn Đôn: Sàn Si (ngay cầu treo, 026 2378 3344) và Sơn Phượng (0914 502 229). Cả hai SĐT chưa được trang chính chủ xác nhận.
- Chưa đưa vào: "Cơm lam gà nướng hồ Lắk" 30 Y Jút, 0898 393 983 (chỉ trang tổng hợp vnguide, trùng số nhà với Pai R'lăm).

## Gỏi lá, quán chay, ăn khuya

- Gỏi lá: không tìm được quán Buôn Ma Thuột đạt quy tắc.
- Chay: xem Giác Đức ở trên; chưa có quán thay thế đạt quy tắc.
- Ăn khuya: Bún đỏ Cô Thúy.

## Không mở được

- nominatim.openstreetmap.org: máy không phân giải được tên miền; dùng Photon và Overpass.
- foody.vn/dak-lak/nem-nuong-thanh-tram và trang Tripadvisor "Cơm lam gà nướng hồ Lắk": 403.
- laktentedcamp.com: 406.
- alltop.vn (quán chay): không kết nối được.

## Bổ sung: toạ độ ăn trưa Buôn Đôn (25/12/2026)

- Sàn Si và Sơn Phượng: OSM không có tên hai quán. Cả hai dùng ghim khu cầu treo (107.783547, 12.886546), mức `duong`. Sàn Si nằm trong khu cầu treo (Saigon Star Travel, tripi); Sơn Phượng ghi "Ngã 3 Cầu Treo" (tripi, Toplist). Hai ghim trùng nhau.
- Thêm Quán cơm Bản Đôn (107.791504, 12.880188): chỉ có mục OSM sửa 11/02/2025, mot-nguon, không giờ, giá, SĐT. Người ghép có thể bỏ nếu muốn chỉ giữ quán có bài viết.
- Chưa thêm Mộc quán - Pi (ĐT681, Ea Wer, 08:30–17:00, 0971 903 903; tripi 06/2025, mytour 07/2025 có vẻ chép lại): chưa có toạ độ.
- Cạnh cổng Vườn (107.8088, 12.8735) OSM có một điểm ăn không tên (sửa 10/2026): không đưa vào vì không có tên.
