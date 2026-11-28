# Đã làm — backend — db

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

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
