# Việc cải tiến tiếp

Cập nhật chiều 26/12/2026, sau đợt 3 trên nhánh `nang-cap-trai-nghiem`. Đây là những chỗ đã biết là chưa tối ưu nhưng chưa làm. Xếp theo mức đáng làm trước.

## Chủ dự án yêu cầu cho đợt sau (26/12/2026)

- **Nút mũi tên trái, phải trên khung ảnh ở trang địa điểm** (`Gallery` trong `src/ui/explore/PlaceDetail.tsx`). Trên máy tính chỉ thấy "1/3" mà không biết lật sao; giờ phải giữ Shift và lăn chuột. Phím mũi tên cũng không lật được ảnh, sửa luôn. Nút phải bấm được bằng bàn phím và rộng ít nhất 44px.
- **Mỗi điểm có 2 tới 3 clip TikTok** (`src/data/videos.json`). Hiện 46 điểm có 1 clip, 37 điểm có 2 clip (tính cả YouTube). Chọn clip khác kênh, khác góc nhìn, đăng gần đây, và mở xem trước khi đưa vào.

## Nên làm trước chuyến đi (tháng 1/2027)

1. **Thử trên điện thoại thật.** Từ trước tới giờ chỉ thử bằng trình duyệt giả lập. Cần thử: kéo thả bằng ngón tay, xoay ngang, máy có tai thỏ, Safari trên iPhone (in lịch, mở khi mất mạng), nút Chỉ đường mở Google Maps rồi quay lại màn Hôm nay, nhìn màn ngoài nắng.
2. **Thêm vào lịch điện thoại (.ics).** Mới kiểm bằng cách đọc file, chưa nhập thử vào Google Calendar hay lịch iPhone.
3. **Mỗi người mở web mới một lần lúc mạng tốt trước khi gửi link cho nhau.** Máy còn giữ bản cũ sẽ mở link bằng bản cũ, không thấy buổi trưa và điểm mới.
4. **Kiểm tra link trong Zalo và Facebook** xem có hiện ảnh và tiêu đề không.
5. **Gọi hỏi lại gần ngày đi.** Giá, giờ mở cửa, chỗ ngủ, suất tour voi, thuyền sang Lak Tented Camp. Chỗ ghi "Chưa rõ giờ mở" hoặc "Mới có một nguồn" thì gọi trước.
6. **Hai chỗ cắm trại còn ghi "Chưa xác minh":** Cốm Camp (clip gần nhất 2023) và K'Bin Camp (clip gần nhất 2024). Thác Gia Long đã ẩn vì khách ghé 8/12/2026 nói khu du lịch ngừng hoạt động.
7. **12 trên 95 điểm chưa có cả ảnh thật lẫn clip:** vườn Troh Bư, Khách sạn Buôn Ma Thuột, Bạch Mã, Zan Homestay, Lak Resort, Nhà khách Yok Đôn, Y Lak, Thái Trí, Lắk Leo, Sơn Phượng, Sàn Si, Dí Ơi. Nhanh nhất là ảnh tự chụp trong chuyến đi.
7a. **25 trên 53 quán ăn, cà phê chưa có giá, 18 quán chưa có giờ mở.** Phần lớn số đã có chỉ từ một nguồn, trang điểm ghi rõ tháng của nguồn.
7b. **41 điểm ghim chỉ đúng tới con đường, 10 điểm chỉ đúng tới xã.** Tới nơi thấy sai thì ghi lại toạ độ thật rồi sửa `lngLat` trong `src/data/places.json`, chạy lại hai lệnh ở cuối trang này.
7c. **Clip TikTok có thể bị chủ kênh xoá.** Trang điểm vẫn có nút "Mở trên TikTok" và nút xem ảnh trên Google Maps. Trước chuyến đi nên bấm thử vài clip.

## Trải nghiệm

8. **Hoàn tác mất khi tải lại trang.** Lịch vẫn còn, nhưng không bấm "Hoàn tác" về bước trước khi tải lại được.
9. **Link chia sẻ khá dài.** Lịch nằm hết trong link vì site không có máy chủ. Muốn link ngắn thì phải có chỗ lưu.
10. **Hai người sửa cùng một lịch theo thời gian thực.** Cần máy chủ, ví dụ Firebase hoặc Supabase, và phải tính lại chuyện riêng tư. Hiện tại gửi link rồi gộp.
11. **Cỡ chữ đang đặt theo px.** Người chỉnh cỡ chữ mặc định của trình duyệt lớn hơn sẽ không thấy chữ to lên. Đổi sang rem; kèm theo sửa ô "Ngày đi" bị cắt mất năm khi phóng trang 200%.
12. **Bàn phím không nhảy được theo ngày ở Lịch trình.** Cần khoảng 45 lần Tab mới tới một điểm ở ngày 3.
13. **Tới sớm hơn giờ mở cửa thì hai nơi ghi khác nhau.** Lịch và bản in ghi giờ tới (7:35) kèm "Mở lúc 8:00"; Hôm nay và file .ics ghi 8:00. Muốn một số thì dòng thời gian phải tự chờ giờ mở.
14. **"Xem thêm gợi ý" từ Hôm nay** mở gợi ý tính theo giờ trong lịch, không theo giờ đang đứng.
15. **Lịch tự xếp luôn ngủ ở Buôn Ma Thuột.** Muốn một đêm ở hồ Lắk thì tự thêm chỗ ngủ, lịch sẽ tính lại đường đi.
16. **Đêm cuối ngủ ngoài phố thì lịch không có chặng về Buôn Ma Thuột.**
17. **Chưa có số km.** Chỉ có phút lái, ước tính cộng thêm 20%.
18. **Tên điểm đè lên chữ "Buôn Ma Thuột" trên bản đồ** ở vài mức phóng.

## Kỹ thuật

19. **Lần đầu mở Lịch trình mất khoảng 1,1 giây ở máy yếu** (đo bằng cách làm chậm CPU 4 lần). Phần còn lại chủ yếu là dựng màn hình.
20. **Gói code chính 140 kB (đã nén).** Muốn giảm tiếp: tải lười phần gộp lịch, chuyển `highlights` và `dishes` sang `placeDetails.json`.
21. **Mất mạng thì chỉ có ảnh đầu của mỗi điểm.** Ảnh thứ hai trở đi chỉ xem được nếu đã từng mở. Bản đồ nền cần mạng.
22. **Thay ảnh thì phải đổi tên file.** Máy đã lưu ảnh cũ sẽ còn hiện ảnh cũ nếu tên giữ nguyên.
23. **Tắt phần chạy khi mất mạng nếu gặp trục trặc:** đổi `src/offline/switch.json` thành `{"off": true}`, commit rồi đưa lên web. Máy đã cài sẽ tự gỡ.
24. **`npm run build:routes` mất khoảng 1,5 giây mỗi cặp điểm.** Thêm một điểm là khoảng 70 cặp. Đường cũ được dùng lại, trừ điểm đã dời chỗ.
25. **Ba lỗi hiếm còn lại từ đợt trước.** (a) Máy đầy bộ nhớ, đang sửa lịch rồi mở một link lịch khác trong cùng tab và bấm "Giữ lịch của mình" thì mất phần chưa lưu được (`usePlanSession.ts`). (b) Sửa cùng một ô giá ở hai tab thì ô ở tab cũ còn hiện số cũ, tổng tiền vẫn đúng (`BudgetRowItem.tsx`). (c) Bấm "Hoàn tác" rồi chạm ngay vào ô nhập trong tích tắc thì có thể bị mất con trỏ (`focusSoon.ts`).

## Thêm dữ liệu mới thì để đâu

- Thẻ, lọc, bản đồ, xếp lịch cần: `src/data/places.json`. Chỉ trang điểm cần (nguồn, ảnh thứ hai trở đi): `src/data/placeDetails.json`. Thêm điểm mới thì thêm cả hai file, test sẽ nhắc.
- Mục Cẩm nang mới: `src/content/guide.json` và `src/content/guideIds.ts`.
- Đường đi và phút lái: chạy `npm run build:matrix`, `npm run build:routes`, không sửa tay.
