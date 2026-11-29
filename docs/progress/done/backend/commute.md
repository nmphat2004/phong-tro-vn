# Đã làm — backend — analytics (thời gian đi làm)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Ước lượng thời gian đi làm, luôn ghi là ước lượng (DeepSeek Harness)

- Việc: `FR-SEARCH-001` / `ENG-032`. **Bài toán:** người thuê làm ở Quận 1 nhưng tìm phòng theo giá, rồi **phát hiện đi làm 50 phút sau khi đã dọn vào**. Đã thêm `GET /analytics/commute?fromLat=&fromLng=&toLat=&toLng=&hour=` và lọc `GET /rooms?workplaceLat=&workplaceLng=&maxCommute=` (trả thêm `commute.minutes` cho từng tin).
- **`BR-SEARCH-001` — luôn là ước lượng:** response có `isEstimate: true` và một câu `note` nêu phương pháp (đường chim bay × 1,4, tốc độ theo khung giờ). Con số phút mà không nói là ước lượng là **hứa điều hệ thống không biết**. Web bắt buộc hiện chữ "Khoảng" + câu đó.
- **`BR-SEARCH-002` — không gọi dịch vụ chỉ đường có phí** (`ADR-010`): toàn bộ tính từ toạ độ, không gọi Google/Mapbox.
- **Tốc độ theo khung giờ** (cao điểm 16 km/h, ngoài 26 km/h): một tốc độ duy nhất sẽ khiến người đi làm lúc 7h30 tin vào con số lạc quan sai.
- **Thiếu toạ độ thì trả `null`** — không đoán. Và `withinCommute()` **không loại** tin thiếu toạ độ: loại oan là mất tin của người đăng.
- `meta.commuteFiltered: true` cho web biết `total` chưa tính bộ lọc đi làm, để không hiện "trang 3/12" sai.
- **Gộp haversine:** trước đây `neighborhood.service.ts` và `image-hash.ts` mỗi chỗ một bản; ba bản sao sẽ cho ba kết quả lệch nhau ở chỗ làm tròn (cùng hai điểm ra "1,2 km" và "1,3 km"). Nay một bản duy nhất ở `rooms/rooms.distance.ts`.
- Mã: `FR-SEARCH-001`, `ENG-032`; `BR-SEARCH-001`, `BR-SEARCH-002`, `AC-COMMUTE-001…006`
- File: `backend/src/analytics/{commute.ts,commute.spec.ts,commute.controller.ts,analytics.module.ts}`, `backend/src/rooms/{rooms.distance.ts,rooms.search.ts,dto/room.dto.ts}`, `backend/src/upload/image-hash.ts`, `frontend/src/components/room/commute-block.tsx`, `frontend/src/lib/messages/commute.ts`, `frontend/src/lib/api/room.api.ts`
- Kiểm: `npx jest src/analytics` **45/45**; `npm test` 45 suite / **507 test**; backend build + eslint sạch; frontend `tsc` + `build` đạt, lint 0 error
- Commit: chưa commit
- **Giới hạn đã biết:** lọc đi làm chạy **sau** khi lấy trang, nên trang có thể ít hơn `limit` tin và `total` không phản ánh bộ lọc. Muốn chính xác phải lưu sẵn khoảng cách vào CSDL hoặc dùng PostGIS — chưa cần ở quy mô hiện tại, nhưng phải biết khi số tin tăng.
- Còn lại: (1) **chưa có bộ lọc trên `/rooms`** — mới có khối trên trang chi tiết; (2) nhập nơi làm trên web hiện phải **dán toạ độ** (chưa có geocode/autocomplete), vì `geocode` cần gọi Nominatim mỗi lần gõ; (3) chưa có E2E API cho commute.
