# Kế hoạch: Bảng kế hoạch du lịch Đắk Lắk

**Spec:** `docs/superpowers/specs/2026-12-24-bang-ke-hoach-du-lich.md` (nguồn sự thật)
**Thiết kế:** `docs/design/2026-12-24-thiet-ke.md` và `docs/design/mock.html` (bắt buộc từ Task 3 trở đi)
**Nội dung:** `docs/research/2026-12-24/cam-nang.json`, `docs/research/2026-12-24/dia-diem.json`

## Global Constraints

- Giao diện tiếng Việt có dấu, câu ngắn, giọng gần gũi. Không dùng emoji làm icon chính (từ Task 3).
- Không backend, không API key lúc chạy. Dịch vụ ngoài lúc chạy chỉ gồm: OpenFreeMap, AWS Terrain Tiles, Open-Meteo.
- Không bịa dữ kiện. Giá, giờ, quán còn mở phải có nguồn và `verifiedAt`; không có thì bỏ trường.
- Ảnh chỉ giấy phép mở, luôn hiện credit. Không cổ vũ cưỡi voi.
- Vùng chạm tối thiểu 44x44px. Chữ tối thiểu 14px, riêng credit ảnh 12px. Tương phản WCAG AA. Dùng được bằng bàn phím. Tôn trọng `prefers-reduced-motion`. Không tràn ngang từ 360px tới 1920px.
- Không bao giờ âm thầm làm mất lịch của người dùng. Lịch cũ `dl-plan-v1` và link cũ `#p=` phải đọc được.
- Toàn dự án được thêm tối đa 3 gói npm. Gói nào được phép thì ghi rõ trong task; task không ghi thì không được cài.
- Test trước, rồi code. Khi đang làm chỉ chạy test liên quan; trước khi commit chạy cả bộ test và build, hai lệnh song song trong một lần gọi. Script đo hoặc chụp màn hình xong trong khoảng một phút.
- Chạy lệnh từ `E:/Daklak_Travel/daklak-travel-map` (ổ đĩa chữ hoa).
- Commit trên nhánh `nang-cap-trai-nghiem`, chỉ `git add` đúng file của task (đang có agent khác ghi vào `docs/`). Không push, không đụng `main`, không xoá file mình không tạo trừ khi task yêu cầu. Mỗi commit kết thúc bằng dòng `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- File mới gọn, một trách nhiệm; component quá khoảng 250 dòng thì tách.

## Task 1: Sửa lỗi nền

**File:** `src/App.tsx`, `src/map/MapView.tsx`, `src/map/map.css`, `src/map/markers.ts`, `index.html`, `vite.config.ts` và test tương ứng.

1. **Pin nghiêng:** MapLibre ghi `transform` inline lên phần tử marker nên `rotate(-45deg)` của `.pin` mất tác dụng, icon và nhãn bị nghiêng. Phần tử gắn vào Marker chỉ làm khung, không có `transform` trong CSS; hình giọt nước xoay nằm ở phần tử con; icon và nhãn luôn nằm ngang. Giữ `data-place-id`, `aria-label` và API `createMarkerElement`, `applyMarkerState`.
2. **Tự xoay sau khi đóng:** listener `moveend` của lần chọn trước phải được gỡ khi đổi điểm hoặc đóng thẻ. Xoay quanh điểm dừng hẳn sau tối đa 8 giây để đỡ tốn pin.
3. **Mất bản đồ khi mạng chập chờn:** lỗi tile lẻ không được chuyển sang danh sách. Chỉ chuyển khi không tạo được bản đồ (không WebGL, tải style hỏng sau 1 lần thử lại, hoặc quá 20 giây chưa `load`). Màn dự phòng có nút "Thử tải lại bản đồ".
4. **Link chia sẻ ghi đè:** mở `#p=` hợp lệ khi đã có lịch khác lưu trong máy thì không ghi đè. Hiện dải thông báo "Bạn đang xem lịch được gửi tới" với hai nút "Dùng lịch này" và "Giữ lịch của mình". Chỉ lưu khi bấm "Dùng lịch này". Chọn xong thì bỏ hash bằng `history.replaceState`. Chưa có lịch nào lưu, hoặc lịch lưu rỗng hay trùng: dùng luôn và bỏ hash. Link hỏng: báo "Link lịch trình bị thiếu hoặc hỏng" và giữ lịch hiện có.
5. **Camera mặc định:** ôm vừa các điểm `goi-y` của các cụm quanh BMT gồm cả hồ Lắk và Buôn Đôn, có tính tới pitch, thanh lọc và thanh đáy. Tính khung từ dữ liệu, không viết cứng toạ độ. Ở 390x844 và 1440x900 mọi pin `goi-y` nằm trong vùng nhìn thấy, không bị thanh lọc hay thanh đáy che.
6. **Màn chờ:** khi bản đồ đang tải hiện khung chờ có chữ "Đang tải bản đồ…" với `aria-live="polite"`, tự mất khi bản đồ sẵn sàng.
7. **index.html:** bỏ thẻ description trùng.
8. **Test nhanh hơn:** phần lớn thời gian chạy test là dựng jsdom cho từng file. Để file test logic thuần chạy môi trường `node`, chỉ test có DOM dùng `jsdom`. Số test không được giảm. Ghi thời gian trước và sau vào báo cáo.

**Kiểm bằng mắt:** chụp 390x844 và 1440x900 bằng `C:/Users/trong/AppData/Local/Temp/claude/s/089942123278/scratchpad/shot/shoot.mjs <thư mục build> <thư mục ảnh>` (build ra thư mục tạm bằng `npm run build -- --outDir <tạm> --emptyOutDir`), mở ảnh ra xem.

## Task 2: Lõi dữ liệu chuyến đi

**File:** `src/lib/itinerary.ts`, `src/lib/storage.ts`, `src/lib/shareCodec.ts`, mới `src/lib/timeline.ts`, `src/lib/planHistory.ts`, `src/lib/search.ts`, và test. Không đổi giao diện ngoài phần cần để build xanh.

Kiểu mới:

```ts
export type CustomId = `c_${string}`;
export interface CustomItem { title: string; durationMin: number }
export interface Plan {
  v: 2;
  days: DayLength;
  slots: Partial<Record<SlotKey, string[]>>;
  unscheduled: string[];
  custom: Record<CustomId, CustomItem>;
  notes: Record<string, string>;   // khoá: id điểm hoặc CustomId
  startDate?: string;              // YYYY-MM-DD
  people?: number;                 // 1..20
}
```

- `upgradePlan(raw: unknown, known: Set<string>): Plan | null`: nhận v1 hoặc v2 không tin cậy, trả về Plan sạch. Id trùng chỉ giữ lần đầu. Buổi không thuộc số ngày đang chọn thì chuyển các điểm sang `unscheduled`. Tên mục riêng tối đa 80 ký tự, ghi chú 300, tối đa 30 mục riêng, thời lượng 5..720.
- `storage`: đọc `dl-plan-v2`, không có thì đọc `dl-plan-v1` rồi nâng cấp; ghi vào `dl-plan-v2`; không xoá khoá v1.
- `shareCodec`: mã hoá v2, giải mã cả v1 và v2, đi qua `upgradePlan`.
- `itinerary`: thêm `addCustom(plan, slot, item)`, `updateCustom`, `setNote(plan, id, text)`, `placeAt(plan, id): SlotKey | 'unscheduled' | null`, `addToSlot(plan, id, slot)`. `slotLoad` tính được mục riêng: có thời lượng, không tính lái xe tới nó, chặng sau vẫn tính từ địa điểm gần nhất trước đó.
- `timeline.ts`: `slotTimeline(plan, key, places, drive): { id: string; arriveMin: number; leaveMin: number; driveMin: number }[]`, phút tính từ 0h. Bắt đầu: sáng 450, chiều 810, tối 1080. `fmtClock(450) === '7:30'`. `dayStops(plan, day)`: danh sách điểm theo thứ tự trong ngày kèm số thứ tự, bỏ qua mục riêng.
- `planHistory.ts`: hook `usePlanHistory(initial)` trả `{ plan, commit(next, label), undo(), undoLabel, replace(next) }`, giữ 20 bước, `commit` với plan không đổi thì không thêm bước.
- `search.ts`: `normalizeVi(s)` bỏ dấu (gồm cả đ), chữ thường; `matchesQuery(place, q)` tìm theo tên và địa chỉ, khớp mọi từ.

Test tối thiểu: nâng cấp v1, link v1 cũ đọc được, dữ liệu hỏng, vượt giới hạn, dòng thời gian qua nhiều chặng, mục riêng giữa hai điểm, hoàn tác, "ho lak" tìm ra "Hồ Lắk", "dray" tìm ra "Thác Dray Nur".

## Task 3: Khung giao diện, điều hướng và token

**File:** mới `src/ui/tokens.css`, `src/ui/Icon.tsx`, `src/ui/shell/AppShell.tsx` và CSS, `src/lib/route.ts`, `src/lib/useRoute.ts`; sửa `src/App.tsx`, `src/main.tsx`, `src/styles.css`, `index.html`.
**Gói được phép:** tối đa 2 gói `@fontsource*` cho font trong bản thiết kế, chỉ nạp subset vietnamese và latin, đúng độ đậm cần dùng. Bỏ link Google Fonts.

- `route.ts`: `parseRoute(hash)`, `formatRoute(route)`. Các route: `#/kham-pha`, `#/kham-pha/<placeId>`, `#/lich-trinh`, `#/lich-trinh/ngay-<1|2|3>`, `#/cam-nang`, `#/cam-nang/<sectionId>`, `#/chuan-bi`. Hash lạ hoặc id lạ thì về `#/kham-pha`. `#p=` vẫn xử lý như Task 1.
- Mở điểm hoặc khu thì thêm vào lịch sử trình duyệt; Back đóng lớp trên cùng trước rồi mới rời trang.
- Khung 4 khu theo thiết kế: điện thoại có thanh 4 tab ở đáy; PC từ 900px có bản đồ luôn hiện và cột khu bên cạnh. MapView chỉ được tạo một lần, không tạo lại khi đổi khu.
- Các khu tạm đặt nội dung hiện có (danh sách điểm, ItineraryPanel, CultureGuide), Chuẩn bị có chỗ trống có chữ. Task sau thay dần.
- Giao diện dùng token, không viết mã màu rời trong CSS mới.

## Task 4: Khám phá và chi tiết điểm

**File:** mới trong `src/ui/explore/` (`ExploreView`, `PlaceCard`, `SearchFilter`, `PlaceDetail`, `SlotPicker`, `PlacePhoto`) kèm CSS và test; thay `PlaceSheet`, `PlaceList`, `FilterBar` khi không còn dùng.

- Thẻ ảnh theo thiết kế: ảnh hoặc hình thay thế, tên, loại, lái xe từ BMT, thời gian chơi, dấu "Đã có trong lịch: sáng ngày 2", dấu "Chưa xác minh" khi có.
- Tìm kiếm không dấu và lọc theo loại, dùng cùng lúc; hiện số kết quả; không có kết quả thì có nút xoá lọc. Pin trên bản đồ lọc theo cùng điều kiện.
- Thẻ và pin đồng bộ: bấm thẻ mở chi tiết và bay tới điểm; bấm pin mở đúng điểm.
- Chi tiết: đủ nội dung cũ, thêm `SlotPicker` cho chọn buổi cụ thể, hiện buổi nào đã đầy, đổi buổi hoặc bỏ khỏi lịch tại chỗ. Mặc định gợi ý `bestSlot`.
- Tấm kéo trên điện thoại có 3 mức (hé, nửa, đầy), kéo được và có nút tương đương cho bàn phím.

## Task 5: Bảng lịch trình

**File:** mới trong `src/ui/plan/` (`PlanView`, `DayColumn`, `SlotBlock`, `PlanItem`, `DayTabs`, `UndoToast`, `TrialBanner`, `CustomItemForm`) kèm CSS và test; thay `ItineraryPanel` khi đủ chức năng, giữ lại các kiểm tra hành vi của `ItineraryPanel.test.tsx`.

- Mỗi mục có giờ đến và rời đi từ `slotTimeline`, ảnh nhỏ, số thứ tự, màu của ngày, chặng lái xe giữa hai mục, ghi chú.
- Điện thoại xem từng ngày qua tab ngày; PC mở rộng được để thấy các ngày cạnh nhau. Kéo thả giữa các buổi và các ngày, kèm cách làm bằng nút và bàn phím.
- Xoá, chuyển, đổi số ngày, thay lịch đều hoàn tác được bằng thông báo "Đã bỏ Hồ Lắk. Hoàn tác".
- Lần đầu mở, chưa có lịch: hiện lịch gợi ý dạng xem thử, có "Dùng lịch này" và "Tự xếp từ đầu". Chưa nhận thì không lưu.
- Lịch gợi ý không chứa điểm chưa xác minh; test kiểm tra điều này và kiểm tra không buổi nào quá tải.
- Thêm hoạt động riêng, ghi chú, chia sẻ, mở Google Maps từng ngày (giữ hành vi cũ).

## Task 6: Bản đồ

**File:** `src/map/*`, mới `src/map/routes.ts`, `src/map/clusters.ts`, `scripts/build-route-lines.ts`, `src/data/routeLines.json`.

- Màu theo độ cao bằng lớp `color-relief` của MapLibre và hillshade theo bảng màu thiết kế. Tra tài liệu MapLibre đúng phiên bản đang cài trước khi viết.
- Pin gần nhau gom thành cụm có số, bấm vào thì phóng tới khi tách ra. Điểm trong lịch hiện số thứ tự và màu ngày. Điểm đang chọn không bao giờ bị gom.
- Khu Lịch trình: vẽ đường của ngày đang xem theo màu ngày, các ngày khác mờ; camera ôm vừa ngày đó.
- Đường thật lấy từ OSRM lúc build, một yêu cầu mỗi giây, lưu polyline rút gọn, nạp lười. Cặp thiếu thì vẽ nét đứt thẳng.
- Góc nhìn mặc định pitch 0 theo thiết kế. Thêm nút "3D" bật tắt góc nghiêng (pitch 55) ở mọi khu có bản đồ; mở một điểm thì nghiêng theo thiết kế.
- Không tăng thời gian thấy nội dung đầu tiên. Tắt địa hình 3D và đường xoay khi `prefers-reduced-motion`.

## Task 7: Nhập dữ liệu đã xác minh

**File:** `src/data/places.json`, `src/data/types.ts`, `src/data/validatePlaces.ts`, `src/lib/defaultPlans.ts`, `src/lib/mapsLink.ts`, `src/data/driveMatrix.json`, ảnh mới trong `public/photos/`, mới `src/content/guide.json`, `src/content/guide.ts`, `src/content/validateGuide.ts` và test. Không làm giao diện.

- Nguồn trong `docs/research/2026-12-24/`, thứ tự ưu tiên khi khác nhau: `xac-minh-2-dia-diem.json` và `xac-minh-2-an-uong.json`, rồi `dia-diem.json`, rồi dữ liệu cũ.
- Thêm vào `Place`: `unverified?: true`, `hidden?: true`, `coordPrecision?: 'duong' | 'xa'` (không ghi nghĩa là đúng điểm), `phone?: string`.
- `unverified`: `gia-long`, `ma-thien`, `kbin-camp`, `com-camp`. `hidden` (không hiện ở đâu, nhưng lịch cũ và link cũ còn chứa thì vẫn đọc được tên): `cho-dem-bmt`, `banh-uot-ba-tui`.
- `coordPrecision: 'xa'`: `mo-vua-voi`, `com-camp`; `'duong'`: `kbin-camp`, `ma-thien`. Với các điểm này `placeUrl` mở Google Maps bằng tên và địa chỉ, và lộ trình cả ngày cũng dùng tên và địa chỉ, không dùng toạ độ.
- Thêm các quán có quyết định `dung` trong `xac-minh-2-an-uong.json`. Giá hoặc giờ chỉ lấy khi quyết định là `dung`.
- Ảnh mới ở `.superpowers/sdd/2026-12-24-bang-ke-hoach-du-lich/photos/`, thông tin credit trong `dia-diem.json`. Ảnh đẹp và đúng nhất đứng đầu: hồ Lắk và Dray Nur đổi ảnh đầu sang ảnh mới có thuyền và thác. Ảnh món và chủ đề dùng cho Cẩm nang.
- Chạy lại `npm run build:matrix` vì toạ độ đổi. Cập nhật thời gian chạy vào `generatedAt`.
- Lịch gợi ý 2, 2,5 và 3 ngày: chỉ gồm điểm không `unverified`, không `hidden`, không `coordPrecision: 'xa'`; không buổi nào quá tải theo `slotLoad`; không chạy ngược hướng; buổi tối dùng quán đã xác minh; có ít nhất một buổi tối ở Arul House hoặc đường Nguyễn Khuyến. Bảo tàng Đắk Lắk nghỉ thứ Hai. Test khoá các điều này.
- `guide.json` từ `cam-nang.json`: bỏ nguồn `thienhanhhospital.com` (trang có dấu hiệu bị tấn công) và bỏ dữ kiện chỉ dựa vào nguồn đó; bỏ số liệu không có nguồn; cập nhật theo vòng xác minh 2 (thuê xe, thuyền hồ Lắk, buổi tối, quán). Bỏ câu "Nhớ đi trước 20:00". Thêm mục `buoi-toi` từ `eveningOptions`.
- `guide.ts` xuất kiểu và dữ liệu đã nối phần văn hoá từ `culture.ts` (id mục giữ nguyên). Validator: id điểm tồn tại và không `hidden`, `sourceIds` tồn tại, nguồn là URL https, ảnh có file thật.

## Task 7b: Giao diện Cẩm nang

**File:** mới `src/ui/guide/*` kèm CSS và test; bỏ `CultureGuide` khi không còn dùng.

- Theo thiết kế mục 4 và 5: ba ô số khẩn cấp là link `tel:`; danh sách mục có câu trả lời ngắn, mở ra có nội dung, nguồn và "Kiểm tra ngày 24/12/2026"; biểu đồ thời gian lái từ BMT tính từ `driveMinutes`; điểm được nhắc tới bấm vào là mở trên Khám phá; route `#/cam-nang/<id>` mở đúng mục.

## Task 8: Chuẩn bị

**File:** mới `src/ui/prep/*`, `src/lib/prep.ts`, `src/lib/weather.ts`, `src/lib/budget.ts` và test.

- Ngày đi và số người lưu trong Plan. Hiện ngày thật trên Lịch trình ("Ngày 1, thứ Bảy 16/1").
- Thời tiết Open-Meteo cho BMT: chỉ gọi khi ngày đi trong tầm dự báo 16 ngày; ngoài tầm hiện khí hậu tháng 1 từ Cẩm nang; lỗi thì ẩn gọn và có nút thử lại. Ghi nguồn Open-Meteo.
- Danh sách cần đặt trước và đồ mang, tick được, có mục sinh ra từ điểm trong lịch, thêm mục riêng. Lưu `dl-prep-v1`.
- Chi phí: người dùng tự nhập, tổng và chia đầu người, chỉ điền sẵn con số có nguồn. Nói rõ phần này chỉ lưu trên máy.

## Task 9: Chia sẻ, in và tốc độ

**File:** `index.html`, `public/og.jpg`, `src/ui/print.css`, phần liên quan.

- Thẻ Open Graph và ảnh xem trước 1200x630 làm từ ảnh có giấy phép mở, có credit; URL tuyệt đối tới trang GitHub Pages.
- Bản in A4 lịch trình: một ngày một khối, có giờ, địa chỉ, ghi chú, không in bản đồ.
- Đo và giảm phần tải đầu tiên; ảnh có kích thước, tải lười, ảnh nhỏ cho thẻ.

## Task 10: Kiểm thử tổng và sửa

- Chụp và kiểm 360x800, 390x844, 768x1024, 1440x900 cho cả 4 khu; đối chiếu `web-design-guidelines`; một agent đóng vai khách dùng thử theo mục 8 của spec; rà code toàn nhánh; sửa lỗi tìm được; phần còn lại ghi vào `docs/cai-tien-tiep.md`.
