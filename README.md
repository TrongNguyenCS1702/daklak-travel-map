# Đắk Lắk · chuyến của mình

Bản đồ 3D vùng Buôn Ma Thuột (web tĩnh, tiếng Việt, mobile-first) để xem trước chuyến đi, đọc về văn hoá và tự xếp lịch trình 2 / 2,5 / 3 ngày.

## Chạy
```bash
npm install
npm run dev          # máy chủ dev
npx vitest run       # test
npm run build        # bản tĩnh vào dist/
npm run build:matrix # tính lại thời gian lái xe (OSRM) sau khi sửa toạ độ
```
Trên Windows hãy chạy từ đường dẫn ổ đĩa chữ hoa (`E:\...`), xem CLAUDE.md.

## Dữ liệu ở đâu
- Địa điểm: `src/data/places.json` (được kiểm bởi `validatePlaces`). Ảnh: `public/photos/` (chỉ Wikimedia Commons, có credit).
- Thời gian lái: `src/data/driveMatrix.json` (tạo bởi `scripts/build-drive-matrix.ts`).
- Lịch gợi ý: `src/lib/defaultPlans.ts`. Văn hoá: `src/content/culture.ts`.
- Việc chủ dự án cần xem: `docs/research/owner-review.md`.

## Bản đồ
- Nền vector: [OpenFreeMap](https://openfreemap.org) (không cần key), dữ liệu © OpenStreetMap contributors.
- Địa hình: AWS Terrain Tiles (terrarium). Không dùng API key lúc chạy.

## Deploy
GitHub Pages qua GitHub Actions (`.github/workflows/deploy.yml`): mỗi lần push lên `main` sẽ test, build và deploy. Vite dùng `base: './'` nên chạy được ở đường dẫn con.
