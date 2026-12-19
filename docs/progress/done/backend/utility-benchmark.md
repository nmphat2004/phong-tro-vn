# Đã làm — backend — analytics (chuẩn điện nước theo quận)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Loại giá nước khoán-theo-tháng khỏi rổ đ/m³ (`ENG-031`)

- Việc: job tổng hợp chuẩn điện nước lấy thêm `waterChargeType` và bỏ qua dòng `WATER` của phòng thu nước khoán theo tháng (`PER_MONTH`) để không làm lệch trung vị/khoảng `p25–p75` đ/m³ thực.
- Mã: `ENG-031`, `FR-MONEY-003`, `BR-MONEY-011`; `AC-BENCH-020/021`
- File: `backend/src/analytics/{utility-benchmark.aggregate.ts,utility-benchmark.aggregate.spec.ts}`
- Kiểm: theo commit gốc: `tsc`, `eslint src --max-warnings=0`, `npm test` 822, `nest build` đạt
- Commit: `4e1406c` (bổ sung mục `done/` vì commit gốc chưa ghi)

### Job tổng hợp chuẩn điện nước theo quận (`ENG-031`)

- Việc: `utility_benchmarks` là bảng **dẫn xuất** và **không có gì ghi vào nó**. Hệ quả: màn `/prices/[district]` và dòng so sánh trong khối chi phí luôn hiện "chưa đủ dữ liệu" — tính năng có API, có giao diện, mà không có số nào.
- Nguồn dữ liệu: `MeterReading.unitPrice` — đơn giá chủ phòng **đã chép lại** cho từng kỳ ghi chỉ số. Đây là con số thật người thuê đang bị tính, khác `Room.electricityCost` (giá niêm yết, có thể đã cũ).
  - Tách quận bằng `extractDistrict()` — **cùng** hàm với web dùng, để job và màn chi phí không ra hai quận khác nhau cho cùng một tin. Địa chỉ không tách được quận thì **bỏ qua**, không gán bừa.
  - `BR-DATA-009`: đầu vào là **mảng `Decimal` trần**, không kèm `roomId`/`leaseId` — không có đường nào truy ngược về một hộ.
  - `BR-MONEY-011`: dưới 30 hộ thì chặn **trước khi** gọi `rebuild()` (đỡ một lượt truy vấn vô ích), và `rebuild()` cũng tự từ chối — hai lớp.
  - Cửa sổ 6 tháng gần nhất: dữ liệu cũ hơn không còn phản ánh giá nay.
  - Một quận lỗi thì đếm `failed` và đi tiếp — job đêm không được sập vì một quận.
- Mã: `ENG-031`, `FR-MONEY-003`, `BR-MONEY-011`, `BR-DATA-009`; `AC-BENCH-001…009`
- File: `backend/src/analytics/{utility-benchmark.aggregate.ts,utility-benchmark.aggregate.spec.ts}`, `backend/src/trust/{maintenance.job.ts,maintenance.job.spec.ts}`
- Kiểm: `npx tsc --noEmit` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **740 test** đạt; `npx nest build` đạt
- Commit: `feat(analytics): job tổng hợp chuẩn điện nước theo quận`
- Còn lại: dữ liệu thật hiện chưa có đủ 30 hộ mỗi quận nên lần chạy đầu vẫn sẽ "chưa đủ dữ liệu" — đó là hành vi đúng của `BR-MONEY-011`, không phải lỗi; `Room.waterChargeType = PER_MONTH` chưa được quy đổi về đ/m³ nên chỉ `MeterReading` được dùng

### Chuẩn điện nước theo quận, ẩn danh và đủ mẫu mới công bố (DeepSeek Harness)

- Việc: `FR-MONEY-003` / `ENG-031`. **Bài toán:** mỗi chủ thu điện 3.500–4.500 đ/kWh, nước 25.000–40.000 đ/m³, **không ai biết mặt bằng chung** — người thuê bị thu cao mà không có căn cứ. Đã thêm bảng `utility_benchmarks` (`district`, `kind`, `period`, `median`, `p25`, `p75`, `sampleSize`) + `GET /analytics/utility-benchmark?district=&kind=&price=` (công khai), và `UtilityBenchmarkService.rebuild()` để tổng hợp.
- **`BR-DATA-009` — ẩn danh là ràng buộc thiết kế:** bảng **không có** `roomId`, `userId`, địa chỉ; `period` chỉ tới cấp **tháng**. `rebuild()` nhận **mảng đơn giá trần**, không nhận bản ghi có `roomId`. Có khoá ngoại tới `rooms` là đủ để suy ngược một hộ dùng bao nhiêu điện — đúng thứ luật này cấm.
- **`BR-MONEY-011` — hai lớp bảo vệ:** code trả `published: false` + lý do khi dưới **30 hộ** (không trả `median`/`p25`/`p75`), **và** ràng buộc `CHECK (sampleSize >= 30)` ở CSDL để không ai vô tình lưu bản dưới ngưỡng. Với 12 hộ, một hộ có máy lạnh chạy cả ngày kéo trung vị lệch hẳn và người thuê tưởng bị thu cao oan.
- **Quyết định:** so với **`p25`–`p75`** chứ không so với trung vị — chênh 200 đ so với trung vị là bình thường, không đáng nói; chỉ ra ngoài khoảng phổ biến mới có nghĩa.
- `normalizeDistrict()` gộp "Quận 1"/"quận 1"/"Quan 1" về một khoá, nếu không thì mẫu bị chia nhỏ và **không bao giờ đủ 30**. `extractDistrict()` (backend, không phải web) tách quận từ địa chỉ tự do; không tách được thì trả `null` — **không đoán bừa**, gán sai quận thì so sai mặt bằng.
- **Lỗi tự sửa:** trung vị ban đầu lấy `sorted[floor(n/2)]` — với mảng chẵn ra sai (8 phần tử cho phần tử thứ 5 thay vì trung bình cộng hai phần tử giữa). Đã sửa vì đây là con số người dùng đọc để biết mình có bị thu cao không.
- Mã: `FR-MONEY-003`, `ENG-031`; `BR-MONEY-011`, `BR-DATA-009`, `AC-UTIL-001…006`, `AC-DISTRICT-001…003`
- File: `backend/prisma/schema.prisma`, migration `20261129000013_add_utility_benchmarks`, `backend/src/analytics/{utility-benchmark.ts,utility-benchmark.spec.ts,utility-benchmark.service.ts,utility-benchmark.controller.ts,analytics.module.ts}`, `backend/src/rooms/{rooms.district.ts,rooms.district.spec.ts,rooms.cost.service.ts}`, `frontend/src/components/room/utility-benchmark-line.tsx`, `frontend/src/lib/messages/utility-benchmark.ts`, `frontend/src/lib/api/room.api.ts`
- Kiểm: migrate 33/33 áp Supabase; `npx jest src/analytics` **45/45**, `src/rooms/rooms.district` **14/14**; `npm test` 43 suite / **483 test**; frontend `tsc` + `build` đạt; `check-docs` sạch
- Commit: chưa commit
- Còn lại: (1) **chưa có job tổng hợp** `utility_benchmarks` — service `rebuild()` đã sẵn nhưng chưa gọi từ `MaintenanceJob`, vì cần dữ liệu điện nước thật theo hộ (hiện `MeterReading` gắn hợp đồng chứ không gắn quận); (2) **chưa có trang** `/prices/[district]` (`SCR-ANALYTICS-04`); (3) dòng so sánh mới hiện trong khối chi phí, chưa có ở `/rooms` danh sách.
