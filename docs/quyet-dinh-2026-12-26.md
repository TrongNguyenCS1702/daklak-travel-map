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
