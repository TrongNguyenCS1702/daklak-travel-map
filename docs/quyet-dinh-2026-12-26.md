# Những gì đã tự quyết trong đợt 2 (đêm 25 rạng sáng 26/12/2026)

Chủ dự án nhờ tự quyết hết nên ghi lại ở đây để xem và đổi nếu không ưng. Đợt trước nằm ở `quyet-dinh-2026-12-25.md`.

## Hình ảnh và dữ liệu

| Đã quyết | Vì sao | Muốn đổi thì |
|---|---|---|
| Không chép ảnh có bản quyền, dù chỉ dùng nội bộ | Site và repo đang công khai, ai cũng mở được | Để repo riêng tư và site có khoá thì tính lại |
| Thay vào đó: ảnh nguồn mở, nút "Xem ảnh trên Google Maps" ở mọi điểm, video YouTube chỉ tải khi bấm | Vẫn xem được ảnh thật của quán mà không phải chép về | Có ảnh tự chụp thì thêm vào, ưu tiên ảnh đó |
| Ảnh món ăn ghi rõ "Ảnh món, không phải ảnh quán"; quán không có ảnh đúng món thì dùng hình vẽ | Không để người xem tưởng đó là quán | Đổi trong dữ liệu ảnh của điểm |
| Điểm đi Lak Tented Camp, Y Lak chỉ đường tới bến thuyền, giờ đi tính cả thuyền | Hai nơi này nằm bên kia hồ, phải có thuyền đón | Vị trí bến là gần đúng theo thông tin cũ, nên gọi hỏi trước |
| Bỏ con số km | Nguồn đường đi chưa có số km chắc, giờ lái mới là thứ cần | Tính thêm khi chạy lại `npm run build:matrix` |

## Lịch trình

| Đã quyết | Vì sao | Muốn đổi thì |
|---|---|---|
| Thêm buổi trưa thành một buổi thật | Kéo thả, chia sẻ, in dùng chung một cách | Không nên đổi |
| Giờ mốc của buổi là giờ tới sớm nhất, không phải giờ bắt đầu đi | Đi xa thì phải rời sớm hơn, không phải tới muộn | Không nên đổi |
| Lịch tự xếp luôn cố có các điểm đáng đi nhất (hồ Lắk, Dray Nur, buôn Akô Dhông…) | Bản đầu tự xếp bỏ sót đúng những chỗ nổi tiếng | Thứ tự nằm ở `src/data/editorOrder.ts` |
| Hai bữa gần nhau không trùng món; lẩu lần hai chỉ khi không còn quán khác | Trưa để trống tệ hơn ăn lẩu lần hai | `src/lib/buildPlan.ts` |
| Chỗ phải hẹn thuyền không tự vào lịch, trừ khi đã thả tim | Không ai muốn tới bến mà không có thuyền | Thả tim điểm đó trước khi xếp |
| Trưa ngày 2 gợi ý là Quán Lắk Leo | Y Lak ngon nhưng phải hẹn thuyền | Đổi chỗ ngay trong lịch |
| Gộp lịch hai người: ghi chú chỉ chép khi tích chọn; chỉ tích sẵn những dòng thêm an toàn | Không đè lên thứ của mình | Không nên đổi |
| Ngủ ngoài phố thì ngày kết thúc ở đó, sáng sau đi từ đó | Trước đây mọi màn trừ bản đồ đều tính về Buôn Ma Thuột | Không nên đổi |
| Quán chỉ có đồ uống không tính là chỗ ăn trưa, ăn tối | Dữ liệu chỉ có món cà phê | Thêm món ăn kèm nguồn vào dữ liệu của quán |
| Chờ mở cửa dưới 1 giờ thì buổi đó vẫn được chọn sẵn | Đến sớm 10 phút không phải lý do đổi buổi | `src/ui/explore` phần chọn buổi |

## Màn Hôm nay

| Đã quyết | Vì sao | Muốn đổi thì |
|---|---|---|
| Web chỉ coi là đang ở đâu khi bạn đã bấm, hoặc đã bấm Chỉ đường và quá giờ tới 20 phút | Đồng hồ không biết bạn còn ngủ hay đã đi | Không nên đổi |
| Chỉ gợi ý bỏ bớt điểm khi trễ từ 45 phút, hoặc chỗ phía sau sẽ đóng cửa | Trễ ít thì cứ đi tiếp, khỏi bận tâm | Hằng số trong `src/lib/today.ts` |
| Trên màn chỉ có một giờ rời và một giờ tới | Hai con số khác nhau thì không biết tin số nào | Không nên đổi |
| Theo ngày của điện thoại | Không cần quyền vị trí | Không cần |
| Mở web trễ cả tiếng mà chưa bấm gì thì hỏi "Bạn đang ở đâu?" | Lượt dùng thử bị báo "Trễ 6 giờ 30" dù đang đi đúng lịch | Không nên đổi |
| "Còn trống" chỉ gợi ý chỗ ghé xong vẫn kịp mọi thứ phía sau | Thêm một chỗ mà điểm sau lùi giờ thì hại nhiều hơn lợi | `src/lib/freeTime.ts` |

## Khác

| Đã quyết | Vì sao | Muốn đổi thì |
|---|---|---|
| Thứ tự "Nên đi trước" do biên tập chọn, thả tim không làm đổi thứ tự | Vừa chạm mà thẻ nhảy chỗ thì khó dùng | `src/data/editorOrder.ts` |
| Lịch lưu ở chỗ mới trong máy (`dl-plan-v3`), vẫn đọc được lịch cũ | Bản web cũ còn mở sẽ xoá mất buổi trưa và điểm mới | Không nên đổi |
| Nút thêm vào lịch điện thoại dùng được cả với lịch gợi ý | Xuất đúng thứ đang thấy | Không cần |
| Bỏ hiệu ứng trượt và tim xếp chồng ở trang điểm | Chỉ để đẹp, làm chậm máy yếu | Bản thiết kế còn mô tả |
| Lưu sẵn ảnh đầu của mỗi điểm để xem khi mất sóng, ảnh sau tải khi mở | Giữ dung lượng nhẹ | Danh sách trong `scripts/precache.ts` |

## Đợt 3, chiều 26/12/2026

| Đã quyết | Vì sao | Muốn đổi thì |
|---|---|---|
| Dùng TikTok làm nguồn chính, nhúng trình phát chính thức, chỉ tải khi bấm | Mới và thật nhất. Không chép clip hay ảnh về web | Clip của từng điểm nằm trong `src/data/videos.json` |
| Check-in là một nút lọc trong Khám phá, không phải khu thứ năm | Hồ Lắk vừa là thiên nhiên vừa là chỗ chụp, tách ra sẽ trùng | Đánh dấu `checkin` ở từng điểm |
| Giá, giờ mở chỉ có một nguồn thì ghi rõ; nguồn trước 2025 thì bỏ | Số cũ dễ làm hụt tiền hơn là không có số | Không nên đổi |
| Dời mốc trung tâm phố về đúng tượng đài Ngã Sáu | Chỗ cũ lệch khoảng 1,5 km, nút chỉ đường về phố dẫn sai | Không nên đổi |
| Vé Dray Nur ghi 50.000đ | Đọc được bảng giá tại cổng trong clip, ghi tháng 7/2026 | Hỏi lại tại quầy |
| Ẩn thác Gia Long | Khách ghé 8/12/2026 nói khu du lịch đã ngừng, đường cỏ rậm | Bỏ `hidden` trong dữ liệu |
| Không đưa Coffe 3 Six, Phở khô 2 tô Phúc | Chưa đủ hai kênh khác nhau quay gần đây, hoặc tên quán đã đổi | Có nguồn mới thì thêm |
| Thêm nhóm "Ăn sáng và ăn vặt" (7 quán), chợ trung tâm và chỗ mua socola | Người dùng thử hỏi ăn sáng, ăn xế và mua quà ở đâu mà web trả lời ít | Sửa ở Cẩm nang, mục Ăn gì |
| Bỏ Trà Trái Cây 1998 và Hà Nội Quán | Một nơi chỉ có một kênh độc lập, nơi kia clip giống quảng cáo; cả hai không rõ vị trí | Có nguồn mới thì thêm |
| Lịch gợi ý: thêm Sêrêpốk Essence lúc hoàng hôn, đi Đá Voi Mẹ thay buôn Jun; bản 3 ngày tách hồ Lắk và thác ra hai ngày | Đối chiếu 15 lịch của khách đi thật. Ngày mệt nhất của bản 3 ngày giảm từ khoảng 3 giờ 25 xuống 2 giờ 45 lái xe | `src/lib/defaultPlans.ts` |
| Vẫn giữ tour voi Yok Đôn | Không lịch nào trong 15 lịch có đi, nhưng đây là cách gặp voi mà không cưỡi | Xoá khỏi ngày 1 trong lịch |
| Điện thoại: thay ba dải hoa văn bằng ba nút ngày có tên điểm | Người dùng thử không hiểu dải hoa văn nói gì | Máy tính vẫn giữ dải |
| Giữ nút 3D dù người dùng thử nói ít cần | Nhỏ, không vướng, và web có hứa bản đồ 3D | Bỏ nút ở góc bản đồ |
| Bản cũ ở `/ban-cu/` lưu lịch riêng, không xem được khi mất mạng | Để chung thì bản cũ xoá mất điểm mới trong lịch | Đã gỡ tối 26/12: chủ dự án chọn bản mới |
