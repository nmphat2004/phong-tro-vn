# Đã làm — backend — db

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Job đêm dọn `fraud_scores` và đối soát `avgRating` (`ENG-016`, `API-003`)

- Việc: hai con số **chép lại** từ dữ liệu khác đều có ngày lệch, và không ai phát hiện:
  - `fraud_scores`: mỗi lần tin được tạo/sửa là một dòng mới, nhưng admin chỉ đọc **bản mới nhất**. Phần còn lại chỉ tốn chỗ và làm chậm index.
  - `Room.avgRating`/`reviewCount`: nguồn sự thật là các dòng `reviews`. `recalculateRoomRating()` giữ đồng bộ khi có đánh giá thêm/sửa/xoá, nhưng nếu một đường code quên gọi (hoặc giao dịch đứt giữa chừng) thì con số sai **vĩnh viễn** — trang danh sách sắp xếp theo `avgRating` xếp sai mà không ai biết.
- Làm gì (`common/data-reconcile.ts`, chạy trong `MaintenanceJob.runDataReconcile`):
  - `pruneFraudScores()`: xoá dòng cũ hơn **180 ngày**. Cùng lý do `LC-010` nhưng ngắn hơn: bằng chứng chấm gian lận chỉ cần tới lúc kết luận vụ việc, và khiếu nại đã có bản ghi riêng.
  - `reconcileRoomRatings()`: **so cả số đếm và trung bình**, không chỉ số đếm — chỉ so số đếm thì bỏ sót trường hợp một đánh giá bị sửa điểm (`rating` đổi, số dòng không đổi).
  - **Điều kiện đếm phải khớp `recalculateRoomRating`**: chỉ `isVerified: true`. Bản đầu tôi đếm tất cả, nên job sẽ "phát hiện lệch" ở mọi tin có đánh giá chưa xác thực rồi ghi lại đúng giá trị cũ — chạy mãi mà không sửa được gì, tệ hơn là không có job.
  - Dung sai `0.0001` khi so `avgRating` để sai số dấu phẩy động không làm job ghi lại mọi tin mỗi đêm.
- Mã: `ENG-016`, `API-003`; `AC-API-030…039`
- File: `backend/src/common/{data-reconcile.ts,data-reconcile.spec.ts}`, `backend/src/trust/{maintenance.job.ts,maintenance.job.spec.ts}`
- Kiểm: `npx tsc --noEmit` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **731 test** đạt; `npx nest build` đạt
- Commit: `feat(db): job đêm dọn fraud_scores và đối soát avgRating`
- Còn lại: job xử lý tối đa 500 tin mỗi đêm (`limit`), nên lần chạy đầu trên bảng lớn cần vài đêm; chưa có bảng ghi lịch sử đối soát (chỉ log)

### Thêm `Room.waterChargeType`, chấm dứt cột tiền nước lưỡng tính (DeepSeek Harness)

- Việc: `Room.waterCost` từ trước chứa hai đơn vị khác nhau (có chủ ghi `đ/m³`, có chủ ghi `đ/tháng`) nên **không phần mềm nào cộng đúng** (`BR-MONEY-004`/`005`). Thêm enum `WaterChargeType` (`PER_M3` | `PER_MONTH`) + cột `waterChargeType` mặc định `PER_M3`; migration backfill 61 phòng theo phân bố dữ liệu thật: 8 phòng `waterCost = 100.000` → `PER_MONTH` (100k/m³ vô lý, là phí tháng), 3 phòng 15.000–25.000 giữ `PER_M3`, 54 phòng `0` giữ `PER_M3`. DTO `CreateRoomDto`/`UpdateRoomDto` nhận `@IsEnum(WaterChargeType)`; form đăng/sửa tin có ô chọn "đồng / m³" hoặc "đồng / tháng"; khối tổng trên `/rooms/[id]` chỉ cộng tiền nước khi là `PER_MONTH`, và hiển thị đơn giá `/m³` khi là `PER_M3`.
- Mã: `API-002`; `BR-MONEY-004`, `BR-MONEY-005`, `FR-MONEY-001`
- File: `backend/prisma/schema.prisma`, migration `20261128000007_add_water_charge_type`, `backend/src/rooms/dto/room.dto.ts`, `packages/money/src/{index.ts,index.test.ts}`, `frontend/src/types/index.ts`, `frontend/src/app/(main)/rooms/[id]/_components/room-summary.tsx`, `frontend/src/app/(main)/post/_components/{room-form-schema.ts,step-basics.tsx}`, `frontend/src/app/(main)/post/{page.tsx,[id]/page.tsx}`, `frontend/e2e/room-detail.spec.ts`
- Kiểm: `npx prisma migrate deploy` áp đạt (14 migration); đối chiếu sau backfill: 54 `PER_M3`/0đ, 1 `PER_M3`/15.000, 2 `PER_M3`/25.000, 8 `PER_MONTH`/100.000; gói money **24/24 test đạt**; backend `tsc`/eslint sạch, 23 suite / 158 test đạt; frontend `tsc` + build đạt; E2E web **10/10** (gồm test kiểm cả nhánh phí tháng lẫn đơn giá/m³ trên dữ liệu Supabase thật)
- Commit: chưa commit
- Còn lại: chưa xử lý tiền điện theo sản lượng — `electricityCost` vẫn là đơn giá `đ/kWh`, muốn ra số tiền phải có chỉ số công tơ (`FR-LEASE-003`). Hàm `usageCost()` đã sẵn cho việc đó.

### Áp 13 migration lên Supabase, giữ nguyên dữ liệu (DeepSeek Harness)

- Việc: Supabase (nơi có dữ liệu thật: 61 phòng, 10 user, 62 thông báo) đang dừng ở 4 migration cũ. Kiểm dữ liệu trước khi áp: không có phòng `type` lạ, không tiền âm, không báo cáo trùng, không `sentiment` lạ, mọi số tiền ≤ 6,5 triệu nên vừa `NUMERIC(18,2)`. Phát hiện **11 dòng `notifications.type = 'ROOM_FLAGGED_FRAUD'`** — giá trị không có trong enum dự kiến, migration sẽ âm thầm đổi thành `NEW_MESSAGE`; đã thêm giá trị đó vào enum `NotificationType` và vào `USING` của migration `20261128000002`. Migration `20261127000002` của Antigravity không idempotent (Supabase đã có sẵn `googleId`, `ipAddress`, `rentalVerified`, `hash`, hai index) nên `migrate resolve --applied` thay vì chạy lại.
- Mã: `API-002`, `API-004`, `API-005`, `API-007`, `API-009`, `ENG-009`, `ENG-016`
- File: `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261128000002_convert_string_columns_to_enums/migration.sql`
- Kiểm: `npx prisma migrate deploy` áp 9 migration còn thiếu, 13/13 đã áp; đối chiếu sau khi áp — `rooms` 61, `users` 10, `reviews` 4, `notifications` 62 (trong đó `ROOM_FLAGGED_FRAUD` đủ 11), `reports` 1, **không mất dòng nào**; `price` là `numeric(18,2)`; 4 CHECK `rooms_*_not_negative`/`rooms_price_positive` có mặt; `npm run test:e2e` 10/10 đạt trên Supabase
- Commit: chưa commit
- Còn lại: `backend/.env` để `DIRECT_URL=localhost` và `DATABASE_URL` trỏ pooler cổng 6543 (transaction mode) — `prisma migrate` **treo** ở cổng đó vì cần advisory lock, phải tạm dùng cổng 5432 (session mode). Cần chủ dự án chốt đổi `DIRECT_URL` sang Supabase session mode để lệnh migrate chạy thẳng


### Enum hoá bốn cột chuỗi tự do (DeepSeek Harness)

- Việc: `ADR-014`/`API-002`. Thêm enum `RoomType` (6 giá trị), `ReportStatus` (3), `NotificationType` (7), `Sentiment` (3); đổi `Room.type`, `Report.status`, `Notification.type`, `Review.sentiment` sang enum. Migration `20261128000002_convert_string_columns_to_enums` đổi kiểu **tại chỗ bằng `USING`** để giữ dữ liệu — `prisma migrate diff` sinh `DROP COLUMN` + `ADD COLUMN` (mất dữ liệu) nên không dùng nguyên. DTO `CreateRoomDto.type`, `UpdateRoomDto.type`, `SearchRoomDto.roomType`, `PriceEstimateQueryDto.type` chuyển sang `@IsEnum`. Nhân đây sửa `PIT-106` (`console.log` → `Logger.warn` có `reviewId` khi chấm cảm xúc lỗi).
- Mã: `API-002`; `ADR-014`, `PIT-601`, `PIT-106`
- File: `backend/prisma/schema.prisma`, migration `20261128000002_convert_string_columns_to_enums`, `backend/src/{notifications/notifications.service,users/users.service,chat/chat.service,reviews/reviews.service,admin/admin.service,admin/admin.controller,rooms/dto/room.dto,analytics/price-estimator.service,analytics/dto/price-estimate-query.dto}.ts`
- Kiểm: `npx prisma validate` đạt; `npx prisma migrate deploy` áp đạt (9 migration); `npx prisma generate` đạt; `npx tsc --noEmit` exit 0; `npx eslint src --max-warnings=0` exit 0; `npm test` 22 suite / 151 test đạt
- Commit: chưa commit
- Còn lại: `frontend` chưa có kiểu enum dùng chung cho `ReportStatus`/`NotificationType` (`RoomStatus` đã có trong `packages/shared-types`); màn `/admin/reports` vẫn so chuỗi — chạy được nhưng chưa chặt kiểu

### Unique báo cáo ở CSDL (DeepSeek Harness)

- Việc: thêm `@@unique([roomId, reporterId])` trên `reports` (migration `20261128000001_add_unique_report_per_user_room`) và bắt `P2002` trong `reportRoom` để hai request song song trả `403` tiếng Việt thay vì `500`. Giữ `findFirst` để báo lỗi sớm khi không đua.
- Mã: `API-005`; `BR-ROOM-009`, `AC-REPORT-001`, `PIT-309`
- File: `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261128000001_add_unique_report_per_user_room/migration.sql`, `backend/src/rooms/rooms.report.ts`, `backend/src/rooms/rooms.report.spec.ts`
- Kiểm: `npx prisma migrate deploy` áp đạt (8 migration); `npx jest src/rooms/rooms.report` 7/7 đạt; `npm test` 22 suite / 151 test đạt; `npx eslint src --max-warnings=0` exit 0
- Commit: chưa commit
- Còn lại: chưa có test tích hợp đua thật hai connection song song (cần DB trong CI)
