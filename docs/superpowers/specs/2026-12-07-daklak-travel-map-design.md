# Bản thiết kế: Web bản đồ du lịch Đắk Lắk 3D

Ngày: 2026-12-07 · Trạng thái: đã chốt qua trao đổi, chờ chủ dự án đọc lại

## 1. Ý định và lý do

Tháng 1/2027 có 2 người bạn từ tỉnh khác về Đắk Lắk chơi. Chủ dự án (người địa phương, ở Đắk Lắk) muốn có một trang web để hai bạn **xem trước chuyến đi**: lướt bản đồ 3D của vùng quanh Buôn Ma Thuột, bấm vào từng địa điểm để xem thông tin, rồi tự gom thành lịch trình.

- Không phải sản phẩm thương mại, không dùng làm portfolio. Thước đo duy nhất: **trải nghiệm người dùng tốt, kết quả đẹp và dùng được**.
- Chủ dự án giao toàn quyền chọn công nghệ: ưu tiên nhanh gọn, hiệu quả.
- Hạn: dùng được trước khi bạn tới (khoảng đầu tháng 1/2027).

## 2. Người dùng và bối cảnh

- 2 người, tuổi khoảng 24–28 (sinh 1998–2002), ở tỉnh khác, chưa rành Đắk Lắk.
- Gu chơi: **thiên nhiên, khám phá, tò mò văn hóa buôn làng**, có chụp ảnh nhưng **không sống ảo là chính**.
- Chuyến đi: **1,5–2 ngày, có thể kéo thành 3 ngày** nếu lịch hấp dẫn. Xuất phát và ngủ ở **Buôn Ma Thuột (BMT)**. Không xuống biển (vùng Phú Yên cũ).
- Phương tiện: chưa chốt, nhiều khả năng **ô tô tự lái**. Mọi thời gian di chuyển tính theo ô tô.
- Xem chủ yếu trên **điện thoại**, mạng 4G, trước chuyến đi (ở nhà, rảnh rỗi).

## 3. Mục tiêu, không làm, và những điều coi như thất bại

**Mục tiêu**
1. Mở ra thấy ngay "wow": bản đồ 3D có địa hình cao nguyên, nghiêng góc nhìn, pin theo cụm quanh BMT.
2. Bấm vào một điểm: camera bay tới, nghiêng 3D quanh điểm đó, hiện thẻ đủ thông tin để quyết định có đi hay không.
3. Gom điểm thành lịch trình theo ngày/buổi, có lịch gợi ý sẵn, web tự cảnh báo khi xếp quá dày hoặc ngược đường.
4. Chia sẻ lịch trình bằng link, mở lộ trình từng ngày trong Google Maps.
5. Có mục đọc trước về văn hóa (khoảng 5 phút đọc).

**Không làm lần này**
- Không đặt phòng, mua vé (chỉ ghi giá tham khảo và link).
- Không có chế độ dùng khi đang đi trên đường ("gần đây có gì", định vị GPS).
- Không có 3D chi tiết từng công trình. 3D = địa hình + góc camera; cảm giác thật lấy từ ảnh.
- Không có tài khoản, backend, cơ sở dữ liệu.
- Không có các điểm vùng biển Phú Yên cũ.

**Coi như thất bại dù vẫn chạy được**
- Trên điện thoại tầm trung bị giật, nóng máy, hoặc chờ trên 5 giây mới thấy bản đồ.
- Thông tin sai thực tế: quán đã đóng, giá vé bịa, giờ mở cửa bịa, cổ vũ cưỡi voi.
- Ảnh hoặc chữ lấy trộm từ blog, TikTok, Facebook.
- Nhìn như Google Maps mặc định hoặc một template web du lịch chung chung.
- Lịch gợi ý không đi nổi trong thực tế (nhồi quá nhiều, chạy ngược hướng).

## 4. Các cách làm đã cân nhắc

| Cách | Ưu | Nhược | Kết quả |
|---|---|---|---|
| **1. Bản đồ thật + địa hình 3D (MapLibre GL JS)** | Đúng vị trí, bay camera được, tính được đường đi; tự đổi màu bản đồ cho hợp chất cao nguyên | Phụ thuộc nguồn tile miễn phí bên ngoài; máy yếu hơi nặng | **Chọn** |
| 2. Sa bàn minh họa tự vẽ (Three.js) | Rất đẹp, độc | Sai tỉ lệ, không tính đường, tốn công gấp nhiều lần, rủi ro trễ hạn | Loại |
| 3. Google My Maps + trang danh sách | Xong trong 1 buổi | Không có "wow", đi ngược ý tưởng ban đầu | Loại |

Cách 1 do Claude (người thiết kế) chọn; chủ dự án đã giao quyền chọn công nghệ và đồng ý.

## 5. Trải nghiệm chi tiết

### 5.1 Màn bản đồ (màn chính)

```
┌──────────────────────────┐
│ Đắk Lắk · chuyến của mình │
│ [Tất cả][Thiên nhiên]    │
│ [Buôn làng][Ăn][Cà phê]  │
│ [Nghỉ][Văn hóa 📖]       │
│                          │
│   bản đồ 3D nghiêng,     │
│   đồi núi nổi khối,      │
│   pin theo cụm quanh BMT │
│                          │
│ ▸ Lịch trình (3 điểm)  ▴ │
└──────────────────────────┘
```

- Lần đầu mở: camera bay nhẹ từ góc cao xuống cụm BMT (khoảng 2–3 giây, bỏ qua được bằng chạm).
- Khung nhìn mặc định ôm các cụm quanh BMT (trung tâm, ven BMT, cụm thác Serepôk, Buôn Đôn–Yok Đôn, hồ Lắk). Kéo ra xa vẫn thấy cả tỉnh, nhưng không có điểm vùng biển.
- Pin có màu và biểu tượng theo **loại**. Hạng hiển thị:
  - `goi-y`: pin đầy đủ, nổi bật.
  - `them`: pin nhỏ hơn.
  - `lan-sau` (Ma Thiên, Chư Yang Lak…): pin mờ, nhãn "để dành lần sau". Khi chọn chuyến 3 ngày, các điểm có `unlockAt3Days` thì hiện rõ như `them`.
- Bộ lọc theo loại; "Văn hóa 📖" mở mục đọc trước.
- Nút la bàn hoặc "về BMT" để đặt lại góc nhìn.

### 5.2 Thẻ địa điểm (trượt lên từ dưới khi bấm pin)

```
┌──────────────────────────┐
│ [ảnh vuốt ngang + credit] │
│ Thác Dray Nur             │
│ 🚗 ~35' từ BMT · ⏱ nửa buổi│
│ 🎟 ~40k · Tháng 1: ít nước │
│ Vì sao nên đi: ...        │
│ Mẹo: ...                  │
│ 📖 Đọc về ... (nếu có)    │
│ [+ Thêm vào lịch] [Maps]  │
└──────────────────────────┘
```

- Khi mở thẻ: camera bay tới điểm, pitch khoảng 60°, xoay chậm quanh điểm (dừng khi người dùng chạm).
- Trường nào chưa xác minh được (giá vé, giờ mở cửa) thì **ẩn**, không đoán.
- "Thêm vào lịch" tự đặt vào buổi phù hợp (`bestSlot`) của ngày đầu tiên còn chỗ; người dùng đổi được.

### 5.3 Lịch trình (panel kéo lên từ dưới, hoặc cột bên phải trên màn hình rộng)

- Chọn độ dài: **2 ngày / 2,5 ngày / 3 ngày**. 2,5 ngày = ngày 3 chỉ có buổi sáng.
- Mỗi ngày gồm sáng, chiều, tối. Mỗi buổi là danh sách điểm, kéo thả đổi thứ tự hoặc đổi buổi.
- Mỗi buổi hiện tổng thời gian (chơi + lái xe) so với sức chứa của buổi; vượt thì báo đỏ "buổi này hơi dày". Thời gian lái giữa các điểm hiện giữa hai thẻ ("🚗 40'").
- Có mục "Chưa xếp" chứa điểm bị đẩy ra khi rút ngắn chuyến (từ 3 xuống 2 ngày). **Không bao giờ âm thầm làm mất điểm.**
- Nút **"Dùng lịch gợi ý"** nạp lịch mặc định theo số ngày đang chọn (hỏi lại trước khi ghi đè).
- Nút **"Chia sẻ"**: tạo link có mã hoá lịch trình; trên điện thoại dùng Web Share, không có thì copy.
- Mỗi ngày có nút **"Mở lộ trình ngày X trong Google Maps"** (xuất phát và kết thúc ở BMT).
- Lịch lưu trong `localStorage` để mở lại vẫn còn (bọc try/catch).

### 5.4 Mục văn hóa đọc trước

Một trang hoặc panel đọc khoảng 5 phút, viết bằng lời riêng, giọng gần gũi cho người trẻ. Các phần (mỗi phần có id để thẻ địa điểm link tới):

- `nha-dai`: Nhà dài Ê Đê và chế độ mẫu hệ
- `nguoi-mnong-ho-lak`: Người M'Nông và hồ Lắk, thuyền độc mộc
- `cong-chieng`: Không gian văn hoá cồng chiêng Tây Nguyên
- `voi`: Voi ở Đắk Lắk, vì sao giờ không còn cưỡi voi (du lịch thân thiện với voi ở Yok Đôn, Buôn Đôn)
- `ca-phe`: Cà phê Buôn Ma Thuột, đôi nét (mùa thu hoạch, mùa hoa)
- `nen-va-khong-nen`: Nên và không nên khi vào buôn (xin phép trước khi chụp người, không tự ý vào nhà, cách cư xử khi được mời rượu cần…)

Nội dung phải kiểm tra từ nguồn uy tín (báo chính thống, trang của tỉnh, Vietnam.travel); chủ dự án sẽ đọc duyệt.

### 5.5 Lịch gợi ý mặc định (đề xuất của Claude, người dùng sửa được trên web)

| | Sáng | Chiều | Tối |
|---|---|---|---|
| **Ngày 1** | Vườn quốc gia Yok Đôn: tour ngắm voi nửa ngày (đặt trước) | Cầu treo Buôn Đôn, mộ Vua Voi | Về BMT: bánh ướt chồng đĩa, chợ đêm, quảng trường |
| **Ngày 2** | Hồ Lắk: chèo thuyền độc mộc, buôn Jun | Thác Dray Nur (trên đường về) | Antenna Glamping (view thành phố) hoặc bò nhúng me |
| **Ngày 3 sáng** (2,5 và 3 ngày) | Bảo tàng Thế giới Cà phê, buôn Akô Dhông | | |
| **Ngày 3 chiều/tối** (3 ngày) | | Hồ Ea Kao lúc hoàng hôn | Cắm trại, nướng ở Cốm Camp hoặc K'Bin, hoặc cà phê phố |

Builder kiểm tra lịch này bằng chính logic cảnh báo của web; nếu bị báo dày thì điều chỉnh và ghi lại lý do.

## 6. Nội dung địa điểm

- Danh sách ứng viên và nguồn: `docs/research/places-research.md`.
- Hạng (tier) như trong file research. Đủ tối thiểu: **12 điểm `goi-y`**, **10 điểm `them`** (ăn uống, cà phê, lưu trú chiếm phần lớn), **2 điểm `lan-sau`**.
- Mỗi điểm phải có: tên, toạ độ (đã kiểm), cụm, loại, thời gian chơi, buổi đẹp nhất, "vì sao nên đi" (1–2 câu viết bằng lời riêng), ít nhất 1 ảnh có ghi nguồn và giấy phép, nguồn tham khảo, ngày xác minh.
- Ghi chú tháng 1 khi có ý nghĩa (thác mùa khô ít nước; Yok Đôn cần đặt tour trước…).

## 7. Ràng buộc

- Toàn bộ giao diện bằng **tiếng Việt có dấu**; font hỗ trợ tốt tiếng Việt.
- **Mobile-first**, chuẩn ở chiều rộng 375px; desktop chỉ cần đẹp và dùng được.
- **Tĩnh hoàn toàn**: không backend, **không cần API key**; host trên dịch vụ tĩnh miễn phí.
- **Ảnh**: chỉ ảnh của chủ dự án, hoặc ảnh giấy phép mở (Wikimedia Commons, CC-BY/CC-BY-SA/CC0/Public Domain) có hiện credit. Tuyệt đối không lấy ảnh từ blog, báo, TikTok, Facebook.
- **Chữ**: viết bằng lời riêng, không chép đoạn văn từ nguồn.
- **Dữ kiện hay thay đổi** (giá vé, giờ mở cửa, quán còn hoạt động) phải có nguồn và `verifiedAt`; không xác minh được thì bỏ trường đó.
- Không quảng bá cưỡi voi hay tắm voi.
- Bản đồ phải hiện attribution đúng yêu cầu của nguồn tile.
- Hiệu năng: thấy bản đồ trong khoảng 3 giây trên 4G với máy tầm trung; không giật khi bay camera.

## 8. Công nghệ đã chốt (quyết định của Claude)

- **Vite + React + TypeScript**, test bằng **Vitest**.
- **MapLibre GL JS** cho bản đồ và terrain 3D.
  - Bản đồ nền vector: OpenFreeMap (không cần key), style gốc `https://tiles.openfreemap.org/styles/liberty`, sau đó đổi màu theo theme riêng.
  - Địa hình: AWS Terrain Tiles dạng terrarium `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png` (`encoding: "terrarium"`, maxzoom 15), thêm lớp hillshade.
  - Nếu một trong hai nguồn không dùng được lúc build, đổi sang MapTiler free (cần key, ghi lại trong README).
- Thời gian lái xe: **tính sẵn lúc build** bằng OSRM (`router.project-osrm.org`), lưu vào JSON; lúc chạy không gọi API. Cặp nào thiếu thì ước lượng theo khoảng cách đường chim bay.
- Host: GitHub Pages hoặc Vercel/Netlify (bản tĩnh). Builder chọn và ghi lại.

## 9. Phần để builder tự quyết

- Bộ màu, typography, chi tiết motion: theo hướng **đất đỏ bazan + xanh cà phê + kem**, chất mộc của cao nguyên, tránh template; dùng skill `frontend-design` nếu có.
- Thư viện kéo thả (hoặc tự viết), cách hiển thị panel trên desktop.
- Tọa độ chính xác từng điểm (tra OSM/Google Maps, ghi nguồn).
- Chọn host.

## 10. Các quyết định Claude đã tự đưa ra (chủ dự án nên lướt qua)

1. Chọn cách 1 (MapLibre) và bộ công nghệ ở mục 8.
2. Lịch gợi ý mặc định ở mục 5.5.
3. Sức chứa buổi: sáng 240 phút (7:30–11:30), chiều 240 phút (13:30–17:30), tối 210 phút (18:00–21:30).
4. Điểm gốc "BMT" = Ngã Sáu (tượng đài Chiến thắng Buôn Ma Thuột).
5. Ma Thiên và Chư Yang Lak để hạng `lan-sau`; chỉ Ma Thiên được "mở khoá" khi chọn 3 ngày.
6. Lịch trình lưu localStorage và chia sẻ qua link, không có tài khoản.

### Ghi chú điều chỉnh khi build (2026-12-08)
- Lịch gợi ý ngày 3 tối dùng **K'Bin** (gần hồ Ea Kao) thay Cốm Camp, để buổi tối không quá dày; Cốm Camp vẫn có trên bản đồ.
- Ghim "Hồ Lắk" đặt ở bến thuyền phía thị trấn Liên Sơn (cạnh buôn Jun) để tính đường đúng; thời gian chơi hồ Lắk 90', buôn Jun 75' cho buổi sáng ngày 2 vừa sức chứa 240'.
- Trại cắm (Cốm Camp, K'Bin, Lak Tented Camp) tính 180' cho một buổi tối nướng/ngồi chơi; ngủ lại là tuỳ chọn.
