# Nghiên cứu địa điểm (bản thô, ngày 2026-12-07)

Danh sách ứng viên gom từ báo du lịch, trang cẩm nang, TikTok và page review địa phương. **Mọi dữ kiện dưới đây phải được builder xác minh lại** (toạ độ, còn hoạt động, giá vé, giờ mở cửa) trước khi đưa vào `src/data/places.json`. Không chép chữ từ nguồn; chỉ dùng để kiểm tra thông tin.

Ghi chú:
- Nhiều bài về quán ăn và cà phê là bài cũ (vài năm trước), rủi ro quán đã đóng hoặc đổi địa chỉ cao.
- Nhóm Facebook kín và comment TikTok chưa đọc được; chỉ thấy tiêu đề và caption. Chủ dự án là người địa phương: hỏi họ để gạch hoặc bổ sung.
- Kết quả TikTok "địa điểm hot BMT" phần lớn là khu vui chơi trẻ em và quán mới mở, đã loại vì không hợp nhóm khách.

## Bối cảnh đã kiểm (cần nêu đúng trên web)

- **Không còn cưỡi voi.** Đắk Lắk dừng dịch vụ cưỡi voi, chuyển sang du lịch thân thiện với voi. Yok Đôn: tour ngắm voi nửa ngày hoặc cả ngày, đi bộ vào rừng, quan sát từ xa, không tắm hay chạm voi. Nguồn: tuoitre.vn/cuoi-voi.html (03/2025), vietnam.travel/vi/node/880, vietnamplus.vn (bài "Đến Yok Đôn, ngắm voi sống tự do giữa đại ngàn"), nongnghiepmoitruong.vn (08/2025).
- **Cụm 3 thác Serepôk**: Dray Nur và Gia Long ở phía Đắk Lắk (xã Ea Na); Dray Sáp ở bờ bên kia, nay thuộc **Lâm Đồng** (Đắk Nông cũ sáp nhập 01/07/2025). Vé khoảng 40.000đ/người lớn (mia.vn, cần xác minh). Tháng 1 mùa khô, nước ít hơn mùa mưa.
- Đắk Lắk mới gồm cả Phú Yên cũ (Nghị quyết 202/2025/QH15), nhưng chuyến này **không đi vùng biển**.
- Thuyền độc mộc hồ Lắk: khoảng 80.000đ/thuyền 30 phút ở buôn Jun; khoảng 150.000đ/thuyền 2 khách 30 phút ở khu du lịch hồ Lắk (VnExpress cẩm nang Đắk Lắk; cần xác minh vì có thể đã đổi).

## Ứng viên

Cột "Hạng": `goi-y` = đề xuất chính, `them` = có trên bản đồ, `lan-sau` = để dành lần sau.
Cụm: `trung-tam`, `ven-bmt`, `nam-serepok`, `tay-bac-buon-don`, `ho-lak`, `xa`.

### Thiên nhiên, khám phá

| id gợi ý | Tên | Cụm | Hạng | Ghi chú | Nguồn |
|---|---|---|---|---|---|
| dray-nur | Thác Dray Nur | nam-serepok | goi-y | Cao hơn 30m, dài khoảng 250m, có cầu treo; khoảng 25km phía Nam BMT | mia.vn/cam-nang-du-lich/thac-dray-nur-buon-ma-thuot-14091; fptshop.com.vn/tin-tuc/danh-gia/thac-dray-nur-182657 |
| ho-lak | Hồ Lắk (chèo thuyền độc mộc) | ho-lak | goi-y | Hồ nước ngọt tự nhiên lớn; đi buổi sáng sớm đẹp nhất | vnexpress.net/cam-nang-du-lich-dak-lak-4453797 |
| yok-don-voi | VQG Yok Đôn: tour ngắm voi | tay-bac-buon-don | goi-y | Khoảng 30 phút lái từ BMT tới cổng (theo vietnam.travel; kiểm lại); tour nửa ngày khoảng 3 giờ; **cần đặt trước** | vietnam.travel/vi/node/880; vietnamplus.vn |
| cau-treo-buon-don | Cầu treo Buôn Đôn | tay-bac-buon-don | goi-y | Cầu treo qua sông Serepôk, rừng khộp | nhandan.vn (Buôn Đôn: điểm đến thân thiện của người và voi) |
| ho-ea-kao | Hồ Ea Kao | ven-bmt | goi-y | Khoảng 12km từ trung tâm, có chèo SUP, đẹp lúc hoàng hôn | vtcnews.vn (01/2025); mia.vn |
| kotam | Khu du lịch KoTam | ven-bmt | them | Km9 QL26 (789 Phạm Văn Đồng), sinh thái cộng đồng | greensm.com/vn-vi/news/khu-du-lich-kotam-buon-ma-thuot |
| gia-long | Thác Gia Long | nam-serepok | them | Cùng cụm, kiểm còn mở cửa không | mia.vn (cụm 3 thác) |
| ma-thien | Đỉnh Ma Thiên (săn mây, cắm trại) | xa | lan-sau (mở khoá 3 ngày) | Khoảng 86km từ BMT, xã Tam Giang (Krông Năng cũ) | latour.vn; vietgiaitri.com (10/2025) |
| chu-yang-lak | Đỉnh Chư Yang Lak | xa | lan-sau | Trekking khoảng 13km, quá nặng cho chuyến này | latour.vn |

### Văn hóa, buôn làng

| id gợi ý | Tên | Cụm | Hạng | Ghi chú | Nguồn |
|---|---|---|---|---|---|
| buon-jun | Buôn Jun (nhà dài M'Nông, ven hồ Lắk) | ho-lak | goi-y | Khoảng 56km phía Nam BMT; có lưu trú nhà dài | greensm.com/vn-vi/news/buon-jun-dak-lak; tienphong.vn |
| bao-tang-the-gioi-ca-phe | Bảo tàng Thế giới Cà phê | trung-tam | goi-y | Kiến trúc nhà dài, đường Nguyễn Đình Chiểu | vnexpress.net/48-gio-o-buon-ma-thuot-4623540 |
| ako-dhong | Buôn Akô Dhông | trung-tam | goi-y | Buôn Ê Đê ngay trong thành phố | mia.vn |
| bao-tang-dak-lak | Bảo tàng Đắk Lắk | trung-tam | them | Kiểm giờ mở cửa | (tìm nguồn chính thức) |
| mo-vua-voi | Mộ Vua Voi (Khun Yu Nốp) | tay-bac-buon-don | them | Gần cầu treo Buôn Đôn | mia.vn/cam-nang-du-lich/buon-don-buon-me-thuot-18855 |
| biet-dien-bao-dai-ho-lak | Biệt điện Bảo Đại (hồ Lắk) | ho-lak | them | Trên đồi nhìn xuống hồ | tienphong.vn |
| chua-sac-tu | Chùa Sắc Tứ Khải Đoan | trung-tam | them | Chùa gỗ cổ | mia.vn |
| lang-ca-phe-trung-nguyen | Làng cà phê Trung Nguyên | trung-tam | them | | mia.vn |

### Ăn uống (bắt buộc xác minh còn mở)

| id gợi ý | Tên | Món | Nguồn |
|---|---|---|---|
| banh-uot-ba-tui | Bánh ướt chồng đĩa Ba Tui, 16 Lý Tự Trọng | bánh ướt chồng đĩa, bánh xèo, tré trộn | page FB "Thống Trần Review Ban Mê" |
| ca-te-quan | Cà Te Quán (bò nhúng me) | bò nhúng me, quán nhậu bình dân | mia.vn/cam-nang-du-lich/quan-ngon-buon-ma-thuot-15360; wanderlog |
| mi-ba-huong | Mì xào giòn Bà Hường, 03 Mạc Thị Bưởi | mì xào giòn | mia.vn |
| mi-quang-co-ut | Mì Quảng Cô Út | ăn sáng | mia.vn |
| bun-do | Bún đỏ (chọn 1 quán, chủ dự án gợi ý) | bún đỏ | mia.vn (cổng chợ Tân An) |
| cho-dem-bmt | Chợ đêm BMT + quảng trường | ăn vặt buổi tối | vnexpress.net/48-gio-o-buon-ma-thuot-4623540 |
| ga-nuong-com-lam | Gà nướng cơm lam (chọn 1 quán, gần hồ Lắk hoặc BMT) | | (cần tìm) |

### Cà phê, chiều tối

| id gợi ý | Tên | Ghi chú | Nguồn |
|---|---|---|---|
| antenna-glamping | Antenna Glamping (hồ Ông Giám) | View rìa thành phố, hợp chiều tối | TikTok @longdichill47 |
| anh-o-dau | Tiệm cà phê Anh Ở Đâu, 75A Nguyễn Đình Chiểu | Sân vườn mộc | mia.vn |
| moc-mong-mo | Mốc Mộng Mơ | Nhà gỗ, sân vườn | mia.vn |
| xua-va-nay | Xưa và Nay, 389 Phan Chu Trinh | Cà phê phố núi | mia.vn |
| gen-c | Gen C Coffee | Cà phê nguyên chất | toplist.vn |

### Lưu trú, cắm trại

| id gợi ý | Tên | Ghi chú | Nguồn |
|---|---|---|---|
| luu-tru-trung-tam | Khách sạn khu trung tâm (không gắn tên cụ thể) | Gợi ý chung: ở quanh Ngã Sáu cho tiện | |
| nha-dai-buon-jun | Ngủ nhà dài ở buôn Jun | Chỉ hợp lịch 3 ngày | tienphong.vn |
| com-camp | Cốm Camp | Cắm trại, Thôn 4 | bandung.io (cắm trại Đắk Lắk) |
| kbin-camp | K'Bin | Cắm trại, Thôn 1 xã Ea Kao | bandung.io |

## Việc builder phải làm với file này

1. Tra toạ độ từng điểm (OSM hoặc Google Maps), ghi nguồn.
2. Kiểm còn hoạt động và giá vé, giờ mở cửa bằng nguồn mới nhất (fanpage chính thức, Google Maps review gần đây). Không kiểm được thì bỏ trường đó.
3. Tìm ảnh giấy phép mở trên Wikimedia Commons; không có thì để ảnh minh hoạ trơn kèm ghi chú "chờ ảnh" và báo chủ dự án.
4. Gửi danh sách cuối cho chủ dự án gạch hoặc bổ sung trước khi chốt.

## Kết quả xác minh (2026-12-08)

Toạ độ lấy từ OpenStreetMap (qua Photon, vì Nominatim bị chặn trong môi trường build). Giá vé, giờ mở cửa: chỉ giữ khi có nguồn rõ (chỉ tour Yok Đôn); các nguồn còn lại mâu thuẫn hoặc cũ nên bỏ.

- **Đã xác minh (tồn tại, toạ độ OSM):** yok-don-voi, ho-lak, buon-jun, dray-nur, gia-long, ho-ea-kao, ako-dhong, bao-tang-the-gioi-ca-phe, bao-tang-dak-lak, biet-dien-bao-dai-ho-lak, chua-sac-tu, nha-day-buon-ma-thuot (thêm mới), lang-ca-phe-trung-nguyen, lak-tented-camp (thêm mới), chu-yang-lak.
- **Toạ độ ước lượng (xem owner-review):** cau-treo-buon-don, mo-vua-voi, ma-thien, com-camp, kbin-camp, cho-dem-bmt, banh-uot-ba-tui, ca-te-quan.
- **Không xác minh được, giữ lại kèm cảnh báo:** banh-uot-ba-tui (không tìm thấy quán "Ba Tui"), ma-thien (không thấy nguồn riêng; "Ma Thiên Lãnh" là nơi khác, ở Lâm Đồng), kbin-camp (nguồn ghi Cư Ê Bur, khác research), antenna-glamping (chỉ có mạng xã hội), cho-dem-bmt (chưa tìm thấy nguồn riêng).
- **Đổi hạng:** bao-tang-dak-lak, chua-sac-tu, biet-dien-bao-dai-ho-lak, lang-ca-phe-trung-nguyen lên `goi-y` vì có ảnh Commons; ho-ea-kao, bao-tang-the-gioi-ca-phe, mo-vua-voi giữ/đặt theo ảnh sẵn có (hai điểm đầu hạ xuống `them` vì Commons chưa có ảnh).
- **Bỏ:** Dray Sáp (nay thuộc Lâm Đồng); KoTam, mi-ba-huong, mi-quang-co-ut, bun-do, ga-nuong-com-lam, anh-o-dau, moc-mong-mo, xua-va-nay, gen-c (chưa xác minh được còn mở, hẹn lần sau); luu-tru-trung-tam, nha-dai-buon-jun, lang-ca-phe (gộp), vùng biển Phú Yên cũ.
