# Cần làm — backend và dữ liệu

> **Tóm tắt:** Nợ kỹ thuật đã xác minh của `backend/` (NestJS 11 + Prisma) và của CSDL: file quá dài, schema lệch migration, không có test, tiền đi qua `Number`, bí mật trong repo, không có CI. Mỗi dòng có điều kiện bắt đầu để biết khi nào làm.
> **Đọc khi:** Mở phiên sửa `backend/`, Prisma, `docker-compose.yml`, hoặc cần biết việc backend nào đang ưu tiên.
> **Không cần đọc nếu:** Chỉ sửa `frontend/` hay tài liệu.

Luật ghi dòng và đóng việc: [update-rules.md](../update-rules.md). Luật khu vực: [backend/AGENTS.md](../../../backend/AGENTS.md).

Cột "Điều kiện" nói khi nào được bắt đầu. Cột "Liên quan" dẫn bằng chứng trong code hoặc sổ lỗi. Không xóa dòng đã xong: chuyển sang [done/](../done/README.md).

## 1. Mã đang dùng

| Mã | Việc | Điều kiện | Liên quan |
|---|---|---|---|
| ENG-001 | Tách `src/rooms/rooms.service.ts` (1.883 dòng, trần 500) theo chức năng: tìm kiếm/lọc quận phường, CRUD phòng, báo cáo tin, thống kê chủ phòng. Tách thành file cùng module (`rooms.search.ts`, `rooms.write.ts`, `rooms.report.ts`, `rooms.district-map.ts`) rồi `RoomsService` gọi lại | **Trước mọi thay đổi khác trên tìm kiếm hoặc đăng tin** | `rooms.service.ts:202` (`findAll`), `:426` (`normalizeSearchQuery`), `:489` (`getDistrictSearchTerms` + `wardMap` ~870 dòng dữ liệu phường); [frontend.md](frontend.md) WEB-002 |
| ENG-002, API-001 | Đồng bộ `schema.prisma` ↔ migration. Các phần thêm sau `init` mà không có file migration: bảng `password_reset_codes`, `users.googleId`; thêm nữa `reviews.ipAddress`, `reviews.rentalVerified`, `room_images.hash`, và giá trị enum `RoomStatus.PENDING`. Migration `20260911000000_add_unique_review_per_user_room` chưa commit | Ngay, trước khi có dữ liệu người thuê thật | `schema.prisma:29` (`googleId`), `:69` (`PENDING`), `:134` (`ipAddress`), `:91` (`hash`), `:241` (`PasswordResetCode`); chi tiết lệch ở [data-model.md](../../architecture/data-model.md) mục 4 |
| ENG-004 | Tiền đi qua số thực: DTO dùng `@Type(() => Number)` cho `price`, `electricityCost`, `waterCost`, `deposit`; controller `analytics` tự `parseFloat`. Đổi sang chuỗi thập phân ở biên, `Decimal` trong service, trả chuỗi ra API | Sau ENG-003 (cần test để không vỡ) | `rooms/dto/room.dto.ts:32-54`, `analytics/analytics.controller.ts:48-60`; `frontend/src/types/index.ts:14` khai `price: number` |
| ENG-005 | `chat.gateway.ts` tắt 5 luật ESLint (`no-floating-promises`, `no-unsafe-argument`, `no-unsafe-member-access`, `require-await`, `no-unsafe-assignment`) và dùng `console.log`. Bật lại từng luật, thay bằng `Logger` của Nest, thêm kiểu cho `payload` JWT | Ngay khi sửa chat | `chat.gateway.ts:1-5`, `:73`, `:92`, `:112`; `chat.service.ts` cũng tắt 4 luật |
| ENG-006 | `backend/.env` đang giữ mật khẩu DB thật và `docker-compose.yml` hardcode `POSTGRES_PASSWORD: 2004`. Tạo `.env.example` (chỉ tên biến), đưa mật khẩu sang biến môi trường, xoay mật khẩu DB đã lộ | **Trước khi đưa lên máy chủ** | `docker-compose.yml:9`; `.gitignore` đã bỏ `.env`, nhưng `backend/.env.supabase` đang nằm trong `git ls-files` |
| ENG-008 | Chưa có `packages/` có mã. Tạo `packages/@phongtro/shared-types` (DTO, enum `Role`/`RoomStatus`, kiểu phản hồi) và `packages/@phongtro/config` (tsconfig, eslint dùng chung) rồi chuyển dần. Giữ `npm` ở hai app đến khi chốt LC-002 | Sau ENG-004 (kiểu tiền đổi trước) | `packages/` hiện chỉ có `AGENTS.md`; kiểu DTO chép tay giữa `backend/src/**/dto` và `frontend/src/types/index.ts` |
| ENG-009 | Phân quyền đang là `Role` enum + `AdminGuard`/`LandlordGuard` (so `user.role`). Đề xuất chuyển sang năng lực (`capabilities`), bỏ rẽ nhánh theo tên vai trò | **Chờ chốt LC-001** | `auth/guards/landlord.guard.ts:23`, `admin.guard.ts:23`; phía web rẽ nhánh vai trò ở 12 chỗ (xem [frontend.md](frontend.md) WEB-005) |
| ENG-010 | `rooms.service.ts` `update` bóc bỏ `status` khỏi DTO nhưng vẫn ghi `...rest`; giao diện (`/dashboard`) gửi `status` rồi báo "thành công" mà không đổi gì. Chọn một: cho chủ phòng đổi trong bảng chuyển trạng thái, hoặc trả lỗi `400` để web biết | Sau ENG-001 | `rooms.service.ts:95`; `backend/src/../frontend/src/app/(main)/dashboard/page.tsx` (mutation đổi trạng thái); `PIT-104` |
| ENG-011 | Đọc `rooms/dto/search-room.dto.ts` trong `findAll`: `minArea`, `maxArea`, `minRating`, `page`, `limit`, `sortBy` truyền qua query dùng `@Type(() => Number)` nhưng `@Min`/`@Max` áp trước khi chuyển kiểu ở một số chỗ; thêm test cho `limit` vượt 100 và `sortBy` lạ | Sau ENG-003 | `room.dto.ts:276-295`; `rooms.service.ts:213-215` (`?? 10`) |
| ENG-015 | `rooms.service.ts` nuốt lỗi chấm gian lận bằng `catch` + `console.error` (`PIT-104`, `PIT-106`): tin có dấu hiệu gian lận vẫn `AVAILABLE`, không biết đã chấm hay chưa. Đẩy sang hàng đợi, hoặc đặt `PENDING` khi chưa chấm, thêm cột `fraudAnalyzedAt` | Sau ENG-001 | `rooms.service.ts` (chỗ gọi `analyzeRoom`) |
| ENG-016 | Không lưu kết quả chấm gian lận: không bảng, không cột, admin chấm lại mỗi lần mở danh sách. Thêm bảng `fraud_scores` (roomId/reviewId, score, details JSON, createdAt) hoặc cột trên `Room`/`Review` | Sau ENG-003 | [data-model.md](../../architecture/data-model.md) |
| ENG-017 | Trọng số và ngưỡng viết cứng ở hai service, khác nhau giữa tin (30/25/15/10/8/60) và đánh giá (50/35/30/25/20/15/10). Gom một file cấu hình có kiểu, dẫn `BR-FRAUD-009`/`FR-FRAUD-009` | Sau ENG-016 | `fake-listing.service.ts`, `fake-review.service.ts` |

## 2. Dữ liệu và CSDL (`API`)

| Mã | Việc | Điều kiện | Liên quan |
|---|---|---|---|
| API-001 | Tạo migration "đồng bộ" một việc mỗi file: (a) `ALTER TYPE "RoomStatus" ADD VALUE IF NOT EXISTS 'PENDING'` ở file riêng (Postgres 15 không chạy `ADD VALUE` trong khối giao dịch của `migrate deploy`); (b) `ALTER TABLE users ADD COLUMN "googleId" TEXT` + unique; (c) `CREATE TABLE password_reset_codes`; (d) `reviews.ipAddress`, `reviews.rentalVerified`, `room_images.hash`. Chạy `npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url <db tạm> --script` để lấy danh sách chênh thật trước | Ngay; cùng ENG-002 | [data-model.md](../../architecture/data-model.md) mục 4 |
| API-002 | `Review.sentiment` là `String` tự do, `Report.status` và `Notification.type` cũng vậy: chuyển sang enum Prisma để CSDL chặn giá trị lạ | Chờ chốt LC-004 | `schema.prisma:131`, `:179`, `:215`; `PIT-601` |
| API-003 | `Room.avgRating` / `reviewCount` là số dẫn xuất lưu sẵn, tính lại ở hai bản sao hàm (`reviews.service.ts:346`, `admin.service.ts:242`). Gộp một hàm, và thêm job đối soát định kỳ | Sau ENG-001 | `PIT-602`; [data-model.md](../../architecture/data-model.md) mục 3.2 |
| API-004 | Không có `CHECK (price >= 0)` ở CSDL cho bốn cột tiền; `DECIMAL(65,30)` rộng quá mức. Đưa về `NUMERIC(18,2)` + `CHECK >= 0` (migration hai bước: thêm cột mới, chép, đổi tên) | Sau khi chốt kiểu tiền ở ENG-004 | migration `20260413155856_init` dòng tạo `rooms` |
| API-005 | `reports` không có unique `(roomId, reporterId)` ở CSDL, chặn trùng ở ứng dụng bằng `findFirst` rồi `create`: hai lần gửi song song tạo hai báo cáo | Ngay, một migration nhỏ | `rooms.service.ts:409-423` |
| API-006 | `Conversation.ownerId` chép lúc tạo từ `Room.ownerId`, không có ràng buộc; chuyển chủ phòng làm hai cột lệch | Khi có tính năng chuyển chủ phòng | `schema.prisma:147` |
| API-007 | Xóa `Room` là xóa cứng và cascade `reviews`, `conversations`, `messages`, `reports`: mất chứng từ khi khách khiếu nại | Chờ chốt LC-003 | [data-model.md](../../architecture/data-model.md) mục 3.4 |
| API-008 | Không có giới hạn tần suất (rate limit) ở backend: `POST /auth/forgot-password` phát OTP mỗi lần gọi, `POST /auth/login` thử mật khẩu không giới hạn. Thêm `@nestjs/throttler` hoặc bộ đếm trong CSDL | Ngay trước khi mở công khai | `auth.controller.ts:24`, `:45`; `PIT-704` |
| API-009 | `passwordResetCode` lưu OTP dạng chữ thường, không giới hạn số lần thử ở CSDL. Lưu dạng băm (hoặc `hash` cột phụ), thêm cột đếm lần sai | Cùng API-008 | `schema.prisma:241-250`; `auth.service.ts:230-246` |

## 3. Ghi chú

- Số dòng file lấy bằng đếm thật: `rooms.service.ts` 1.820 dòng theo `(Get-Content … | Measure-Object -Line).Lines`, 1.883 dòng theo số đo của [system-overview.md](../../architecture/system-overview.md) (chênh do cách đếm dòng cuối). Số nào cũng vượt trần 500.
- Mã việc ở mục 1 là nguồn cấp số duy nhất (`ENG-`); tài liệu khác chỉ dẫn lại, không tự cấp. Mục 7 của [system-overview.md](../../architecture/system-overview.md) đã dùng đúng các mã này (`ENG-001` tách `rooms.service.ts`, `ENG-002` đồng bộ migration, `ENG-010` chủ phòng đổi trạng thái).
- Mã `API-003` khác `ENG-008` (gói kiểu dùng chung) vì một cái chạm dữ liệu, một cái chạm gói npm.

