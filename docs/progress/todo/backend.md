# Cần làm — backend và dữ liệu

> **Tóm tắt:** Nợ kỹ thuật đã xác minh của `backend/` (NestJS 11 + Prisma) và của CSDL. Đợt này đã đóng phần lớn nợ code (tách file, tiền qua chuỗi, năng lực, test, Playwright web); phần còn lại đều **cần Postgres chạy** (migration/CSDL) hoặc cần môi trường có backend (E2E API). Mỗi dòng có điều kiện bắt đầu.
> **Đọc khi:** Mở phiên sửa `backend/`, Prisma, `docker-compose.yml`, hoặc cần biết việc backend nào đang ưu tiên.
> **Không cần đọc nếu:** Chỉ sửa `frontend/` hay tài liệu.

Luật ghi dòng và đóng việc: [update-rules.md](../update-rules.md). Luật khu vực: [backend/AGENTS.md](../../../backend/AGENTS.md).

Cột "Điều kiện" nói khi nào được bắt đầu. Cột "Liên quan" dẫn bằng chứng trong code hoặc sổ lỗi. Không xóa dòng đã xong: chuyển sang [done/](../done/README.md).

> **Chặn chung:** Docker Desktop và PostgreSQL chưa chạy trên máy phát triển, nên **mọi việc cần migration** (`API-002`, `API-004`, `API-005`, `API-006`, `API-007`, `API-009`, `ENG-016`, cột `User.capabilities` của `ENG-009`) chưa làm được. Bật `docker compose up -d` rồi làm theo thứ tự ở mục 2.

## 1. Mã đang dùng

| Mã | Việc | Điều kiện | Liên quan |
|---|---|---|---|
| ENG-003 | Còn lại **E2E API đủ luồng** (`test/app.e2e-spec.ts` mới có 2 test smoke). Unit test đã phủ đủ 9 module (`rooms`, `chat`, `users`, `auth`, `upload`, `admin`, `notifications`, `fraud`, `reviews`, `analytics`) | Cần Postgres chạy (Docker) | [done/backend/rooms.md](../done/backend/rooms.md); [ADR-016](../../architecture/decisions.md) |
| ENG-004 | ~~Tiền đi qua số thực ở ba service đọc~~ — đã gom về `src/common/money-stat.ts` (chỉ để tính thống kê) và thêm `PriceEstimateQueryDto` thay `parseFloat` trần ([done/backend/rooms.md](../done/backend/rooms.md)). Còn lại: `packages/money` cho phép **cộng/trừ** tiền chính xác | Cùng `ENG-008` | `analytics/analytics.controller.ts` |
| ENG-008 | ~~Chưa có `packages/` có mã~~ — đã mở `@phongtro/shared-types` (`Role`, `RoomStatus`, kiểu tiền) và nối vào hai app bằng `file:` ([done/docs/packages.md](../done/docs/packages.md)). Còn lại: chuyển kiểu phản hồi `Room`/`Review`/`Conversation` sang gói; thêm `packages/money` khi làm `FR-MONEY-001` | Từng kiểu một, mỗi lần một commit | `packages/README.md` |
| ENG-009 | ~~Phân quyền `Role` enum + `AdminGuard`/`LandlordGuard` so `user.role`~~ — đã chuyển sang năng lực (`src/auth/capabilities.ts`, guard hỏi `can()`, 5 nhánh vai trò còn lại đã thay): [done/backend/auth.md](../done/backend/auth.md). Còn lại: **cột `User.capabilities`** trong `schema.prisma` + migration | Cần Postgres | `auth/guards/*.guard.ts`; `frontend` đã xong (`WEB-007`) |
| ENG-010 | ~~`rooms.write.ts` `updateRoom` bóc `status` mà web vẫn gửi~~ — đã thêm `PUT /rooms/:id/status` theo bảng chuyển `BR-ROOM-005` ([done/backend/rooms.md](../done/backend/rooms.md)). Còn lại: **chưa bấm thử trên trình duyệt** | Trước khi mở công khai | `frontend/src/app/(main)/dashboard/page.tsx` |
| ENG-011 | ~~DTO tìm kiếm nhận `limit` vượt 100, `sortBy` lạ~~ — đã thêm `@IsInt`/`@IsIn`/`@Max` ([done/backend/rooms.md](../done/backend/rooms.md)). Còn lại: gỡ mặc định trùng ở `rooms.search.ts` (`PIT-108`) | Cùng lúc với `ENG-004` phần 2 | `rooms.search.ts` |
| ENG-015 | ~~`rooms.write.ts` nuốt lỗi chấm gian lận bằng `console.error`~~ — đã thay bằng `Logger.warn` có `roomId` ([done/backend/rooms.md](../done/backend/rooms.md)). Còn lại: cột `fraudAnalyzedAt` để biết lần nào chấm hỏng, chuyển sang `ENG-016` | Cùng `ENG-016` | `rooms.write.ts` |
| ENG-016 | Không lưu kết quả chấm gian lận: không bảng, không cột, admin chấm lại mỗi lần mở danh sách, và lỗi chấm không để lại dấu (`ENG-015`). Thêm bảng `fraud_scores` (roomId/reviewId, score, details JSON, createdAt) hoặc cột `fraudAnalyzedAt` trên `Room`/`Review` | Cần Postgres (migration) | [data-model.md](../../architecture/data-model.md) |
| ENG-017 | ~~Trọng số và ngưỡng viết cứng ở hai service~~ — đã gom vào `src/fraud/fraud.config.ts` ([done/backend/fraud.md](../done/backend/fraud.md)). Còn lại: đọc ngưỡng từ biến môi trường | Khi cần chỉnh ngưỡng không deploy | `fake-listing.service.ts`, `fake-review.service.ts` |

## 2. Dữ liệu và CSDL (`API`)

| Mã | Việc | Điều kiện | Liên quan |
|---|---|---|---|
| API-002 | `Review.sentiment` là `String` tự do, `Report.status`, `Notification.type` và `Room.type` cũng vậy: chuyển sang enum Prisma để CSDL chặn giá trị lạ | Đã chốt ở `ADR-014` (gồm cả `Room.type`) | `schema.prisma:56`, `:131`, `:179`, `:215`; `PIT-601` |
| API-003 | ~~`Room.avgRating` / `reviewCount` tính lại ở hai bản sao hàm~~ — đã gộp một hàm `recalculateRoomRating` ([done/backend/reviews.md](../done/backend/reviews.md)). Còn lại: **job đối soát định kỳ** phát hiện dòng lệch | Sau `ENG-015` (cần hàng đợi) | `PIT-602`; [data-model.md](../../architecture/data-model.md) mục 3.2 |
| API-004 | Không có `CHECK (price >= 0)` ở CSDL cho bốn cột tiền; `DECIMAL(65,30)` rộng quá mức. Đưa về `NUMERIC(18,2)` + `CHECK >= 0` (migration hai bước: thêm cột mới, chép, đổi tên) | Sau khi chốt kiểu tiền ở ENG-004 | migration `20260413155856_init` dòng tạo `rooms` |
| API-005 | `reports` không có unique `(roomId, reporterId)` ở CSDL, chặn trùng ở ứng dụng bằng `findFirst` rồi `create`: hai lần gửi song song tạo hai báo cáo | Ngay, một migration nhỏ | `rooms.report.ts` |
| API-006 | `Conversation.ownerId` chép lúc tạo từ `Room.ownerId`, không có ràng buộc; chuyển chủ phòng làm hai cột lệch | Khi có tính năng chuyển chủ phòng | `schema.prisma:147` |
| API-007 | Xóa `Room` là xóa cứng và cascade `reviews`, `conversations`, `messages`, `reports`: mất chứng từ khi khách khiếu nại | `LC-011` đã chốt (`BR-ROOM-008`: ẩn mềm `HIDDEN` + `deletedAt`) | [data-model.md](../../architecture/data-model.md) mục 3.4 |
| API-008 | Không có giới hạn tần suất (rate limit) ở backend: `POST /auth/forgot-password` phát OTP mỗi lần gọi, `POST /auth/login` thử mật khẩu không giới hạn. Thêm `@nestjs/throttler` hoặc bộ đếm trong CSDL. **Chặn:** phải hỏi chủ dự án trước khi thêm gói `@nestjs/throttler` | Ngay trước khi mở công khai | `auth.controller.ts`; `PIT-704` |
| API-009 | `passwordResetCode` lưu OTP dạng chữ thường, không giới hạn số lần thử ở CSDL. Lưu dạng băm (hoặc `hash` cột phụ), thêm cột đếm lần sai | Cùng API-008 | `schema.prisma:241-250`; `auth.service.ts:230-246` |

## 3. Ghi chú

- Số dòng file lấy bằng đếm thật (`.split('\n')` sau khi chuẩn hoá CRLF): `rooms.service.ts` nay **84 dòng** sau `ENG-001`; `rooms.ward-names.ts` 857 dòng và `rooms.district-names.ts` 497 dòng là dữ liệu tra cứu địa danh, thân file chỉ có một object literal nên không tính vào trần 500 dòng thiết kế cho code (đã ghi `LIMIT:` ở đầu `rooms.ward-names.ts`). Trần này áp cho code, không áp cho dữ liệu bảng.
- Mã việc ở mục 1 là nguồn cấp số duy nhất (`ENG-`); tài liệu khác chỉ dẫn lại, không tự cấp. Mục 7 của [system-overview.md](../../architecture/system-overview.md) đã dùng đúng các mã này (`ENG-002` đồng bộ migration, `ENG-010` chủ phòng đổi trạng thái).
- Mã `API-003` khác `ENG-008` (gói kiểu dùng chung) vì một cái chạm dữ liệu, một cái chạm gói npm.

