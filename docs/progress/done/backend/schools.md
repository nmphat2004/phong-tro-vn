# Đã làm — backend — analytics (trường gần)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Lọc danh sách tin theo trường (`FR-SEARCH-002`, `ENG-033`)

- Việc: `GET /analytics/schools` đã trả trường gần một toạ độ, nhưng người tìm phòng **không lọc được** danh sách tin theo trường — phải tự mở từng tin xem có gần trường mình không. Nay có `nearSchoolId` + `schoolRadiusKm` trên `GET /rooms`.
  - `rooms/rooms.school-filter.ts`: `resolveSchool()` đọc toạ độ từ **cache** `poi_schools` (không gọi mạng mỗi lần bấm lọc); `resolveRadius()` mặc định 3 km, chặn trên 20 km; `isNearSchool()` + `schoolDistanceKm()` dùng chung một bản haversine với commute.
  - **`BR-SEARCH-004`, hai quyết định quan trọng:**
    1. Tin **thiếu toạ độ bị loại**, không được coi là "gần trường". Coi là đạt là nói dối người dùng theo hướng có lợi cho tin đăng — đúng kiểu lỗi bộ lọc này phải tránh.
    2. Trường không có trong cache trả **`400`** kèm cách sửa, không lặng lẽ bỏ bộ lọc. Bỏ lọc mà không nói là cách tệ nhất để "không tìm thấy gì".
  - Lọc **sau** khi lấy trang (cùng cách `maxCommute`): haversine không diễn đạt được bằng Prisma, `$queryRaw` với công thức đó khó đọc khó test. Đổi lại `meta.schoolFiltered: true` + `schoolRadiusKm` để web không hiện "trang 3/12" sai. Thêm `meta.filteredCount`; giữ `commuteCount` cũ cho client đang đọc nó.
  - Tin trả về kèm `nearSchool: { osmId, name, distanceKm }` để web hiện "cách ĐH Bách Khoa 1,2 km". Lọc trường và lọc đi làm **kết hợp được** (giao hai điều kiện).
- Mã: `FR-SEARCH-002`, `ENG-033`; `BR-SEARCH-003`, `BR-SEARCH-004`, `BR-ROOM-006`; `AC-SCHOOL-001…008`, `AC-SEARCH-010…014`
- File: `backend/src/rooms/{rooms.school-filter.ts,rooms.school-filter.spec.ts,rooms.search.ts,dto/room.dto.ts}`, `backend/test/school-filter.e2e-spec.ts`
- Kiểm: `npx tsc --noEmit -p tsconfig.json` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **57 suite / 678 test** đạt; `npm run test:e2e` **108/108** đạt (thêm 5 ca lọc trường); `npx nest build` đạt
- Commit: `feat(trust,search): nối phiếu quá hạn vào uy tín, lọc gần trường, báo hai bên khi đóng khiếu nại`
- Còn lại: chưa có **bộ chọn trường trên web** — web phải gọi `GET /analytics/schools` trước để lấy `osmId` rồi mới truyền vào `GET /rooms`.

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
