# Đã làm — backend — analytics (trường gần)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Trường học gần đây, có cache và ghi nguồn (DeepSeek Harness)

- Việc: `FR-SEARCH-002` / `ENG-033`. **Bài toán:** phụ huynh và sinh viên tìm theo **trường**, không theo quận. `neighborhood.service.ts` đã có POI trường nhưng chỉ dùng để chấm điểm, không tra được. Đã thêm bảng cache `poi_schools` + `GET /analytics/schools?lat=&lng=&limit=` (công khai) và khối "Trường học gần đây" trên `/rooms/[id]`.
- **`BR-SEARCH-003`:** dữ liệu lấy từ **OpenStreetMap**, response trả `source: 'OpenStreetMap'` và **web hiện nguồn ngay dưới danh sách**. Không ghi nguồn thì người dùng tưởng hệ thống tự khảo sát, và không hiểu vì sao thiếu một trường họ biết là có thật. Không cho người dùng tự thêm trường.
- **Vì sao cache:** Overpass là dịch vụ công cộng **miễn phí có giới hạn tần suất** — gọi lại cho mỗi lần tìm kiếm sẽ bị chặn, và chặn cả người dùng khác. Cache theo **ô lưới ~1 km** nên nhiều lần tìm gần nhau dùng chung; sống 30 ngày (trường ít đổi).
- **Overpass lỗi không làm hỏng trang:** trả mảng rỗng, ghi log. Một khối gợi ý không hiện được không đáng làm sập trang chi tiết phòng. Ghi cache lỗi cũng không ảnh hưởng kết quả trả cho người dùng.
- Số phút đi bộ là **ước lượng theo đường chim bay** (`BR-SEARCH-001`), tốc độ 5 km/h, và web ghi rõ "Số phút là ước lượng".
- Mã: `FR-SEARCH-002`, `ENG-033`; `BR-SEARCH-003`, `BR-SEARCH-001`, `AC-SCHOOL-001…004`
- File: `backend/prisma/schema.prisma`, migration `20261129000014_add_poi_schools`, `backend/src/analytics/{schools.ts,schools.spec.ts,schools.service.ts,schools.controller.ts,analytics.module.ts}`, `frontend/src/components/room/nearby-schools-block.tsx`, `frontend/src/lib/messages/schools.ts`, `frontend/src/lib/api/room.api.ts`
- Kiểm: migrate 34/34 áp Supabase; `npx jest src/analytics/schools` **15/15**; `npm test` 46 suite / **522 test**; backend build + eslint sạch; frontend `tsc` + `build` đạt, lint 0 error
- Commit: chưa commit
- Còn lại: (1) **chưa có lọc `nearSchoolId` trên `GET /rooms`** — mới có khối xem, chưa lọc/sắp được theo trường; (2) **chưa có bộ chọn trường** từ danh sách, người dùng chưa chọn trường được (dữ liệu trường hiện chỉ hiện theo toạ độ phòng); (3) chưa có job làm mới cache định kỳ — cache chỉ điền khi có người xem; (4) chưa có E2E API cho endpoint này (Overpass thật không ổn định trong test).
