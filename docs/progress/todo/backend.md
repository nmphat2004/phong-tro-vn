# Cần làm — backend và dữ liệu

> **Tóm tắt:** Nợ kỹ thuật đã xác minh của `backend/` (NestJS 11 + Prisma) và của CSDL. Đợt này đã đóng phần lớn nợ code (tách file, tiền qua chuỗi, năng lực, test, Playwright web); phần còn lại đều **cần Postgres chạy** (migration/CSDL) hoặc cần môi trường có backend (E2E API). Mỗi dòng có điều kiện bắt đầu.
> **Đọc khi:** Mở phiên sửa `backend/`, Prisma, `docker-compose.yml`, hoặc cần biết việc backend nào đang ưu tiên.
> **Không cần đọc nếu:** Chỉ sửa `frontend/` hay tài liệu.

Luật ghi dòng và đóng việc: [update-rules.md](../update-rules.md). Luật khu vực: [backend/AGENTS.md](../../../backend/AGENTS.md).

Cột "Điều kiện" nói khi nào được bắt đầu. Cột "Liên quan" dẫn bằng chứng trong code hoặc sổ lỗi. Không xóa dòng đã xong: chuyển sang [done/](../done/README.md).

> **Chặn chung:** đã hết. 13 migration đã áp lên Supabase (dữ liệu thật giữ nguyên) và Postgres local. Lưu ý vận hành: `prisma migrate` **treo** nếu trỏ pooler cổng 6543 (transaction mode); dùng cổng 5432 (session mode) — xem [done/backend/db.md](../done/backend/db.md).

## 1. Mã đang dùng

| Mã | Việc | Điều kiện | Liên quan |
|---|---|---|---|
| ENG-003 | ~~Còn lại **E2E API đủ luồng**~~ — đã có 29 ca / 6 suite: phân trang, tiện nghi, đăng ký/đăng nhập, trùng email, sai mật khẩu, 401, đăng tin + chi tiết, người thuê 403, chuyển trạng thái, giá dạng số bị từ chối, rate limit, chỉ số điện nước, điểm gian lận đã lưu, đánh giá, báo cáo, máy chấm chặn đánh giá ([done/backend/reviews.md](../done/backend/reviews.md)). Còn lại: upload ảnh, thông báo, thống kê admin | Khi có nhu cầu | [ADR-016](../../architecture/decisions.md) |
| ENG-004 | ~~Tiền đi qua số thực ở ba service đọc~~ — đã gom về `src/common/money-stat.ts` (chỉ để tính thống kê) và thêm `PriceEstimateQueryDto` thay `parseFloat` trần ([done/backend/rooms.md](../done/backend/rooms.md)). Còn lại: `packages/money` cho phép **cộng/trừ** tiền chính xác | Cùng `ENG-008` | `analytics/analytics.controller.ts` |
| ENG-008 | ~~Chưa có `packages/` có mã~~ — đã mở `@phongtro/shared-types` (`Role`, `RoomStatus`, kiểu tiền) và nối vào hai app bằng `file:` ([done/docs/packages.md](../done/docs/packages.md)). Còn lại: chuyển kiểu phản hồi `Room`/`Review`/`Conversation` sang gói; thêm `packages/money` khi làm `FR-MONEY-001` | Từng kiểu một, mỗi lần một commit | `packages/README.md` |
| ENG-009 | ~~Phân quyền `Role` enum + `AdminGuard`/`LandlordGuard` so `user.role`~~ — đã chuyển sang năng lực (`src/auth/capabilities.ts`, guard hỏi `can()`, 5 nhánh vai trò còn lại đã thay); cột `User.capabilities` đã có trên Supabase (migration `20261128000006`) và `capabilitiesOf()` đọc cột trước, rỗng thì suy từ `role`. **Đã đóng** ([done/backend/auth.md](../done/backend/auth.md)) | — | — |
| ENG-010 | ~~`rooms.write.ts` `updateRoom` bóc `status` mà web vẫn gửi~~ — đã thêm `PUT /rooms/:id/status` theo bảng chuyển `BR-ROOM-005` ([done/backend/rooms.md](../done/backend/rooms.md)). Đã kiểm qua E2E API (RENTED → AVAILABLE bị 400). Còn lại: chưa bấm thử bằng chuột trên trình duyệt | Trước khi mở công khai | `frontend/src/app/(main)/dashboard/page.tsx` |
| ENG-011 | ~~DTO tìm kiếm nhận `limit` vượt 100, `sortBy` lạ~~ — đã thêm `@IsInt`/`@IsIn`/`@Max` ([done/backend/rooms.md](../done/backend/rooms.md)). Còn lại: gỡ mặc định trùng ở `rooms.search.ts` (`PIT-108`) | Cùng lúc với `ENG-004` phần 2 | `rooms.search.ts` |
| ENG-015 | ~~`rooms.write.ts` nuốt lỗi chấm gian lận bằng `console.error`~~ — đã thay bằng `Logger.warn` có `roomId` ([done/backend/rooms.md](../done/backend/rooms.md)). Còn lại: cột `fraudAnalyzedAt` để biết lần nào chấm hỏng, chuyển sang `ENG-016` | Cùng `ENG-016` | `rooms.write.ts` |
| ENG-016 | ~~Không lưu kết quả chấm gian lận~~ — đã có bảng `fraud_scores` + `FraudScoreService`; admin đọc bản mới nhất bằng một truy vấn thay vì chấm lại toàn bộ ([done/backend/fraud.md](../done/backend/fraud.md)). Còn lại: job dọn dòng cũ và job đối soát định kỳ (`API-003`) | Khi bảng phình | [data-model.md](../../architecture/data-model.md) |
| ENG-017 | ~~Trọng số và ngưỡng viết cứng ở hai service~~ — đã gom vào `src/fraud/fraud.config.ts`, và ngưỡng quyết định (flag/reject) đọc được từ `FRAUD_FLAG_SCORE`/`FRAUD_REJECT_SCORE` không cần deploy lại ([done/backend/fraud.md](../done/backend/fraud.md)). Còn lại: trọng số từng luật vẫn là hằng số | Khi cần chỉnh trọng số không deploy | `fake-listing.service.ts`, `fake-review.service.ts` |

## 2. Dữ liệu và CSDL (`API`)

| Mã | Việc | Điều kiện | Liên quan |
|---|---|---|---|
| API-002 | ~~Bốn cột chuỗi tự do~~ — đã là enum `RoomType`/`ReportStatus`/`NotificationType`/`Sentiment`, đã áp lên Supabase; kiểu `ReportStatus`/`NotificationType` + nhãn tiếng Việt đã có trong `packages/shared-types` và màn `/admin/reports` dùng chúng. **Đã đóng** ([done/backend/db.md](../done/backend/db.md)) | — | — |
| API-003 | ~~`Room.avgRating` / `reviewCount` tính lại ở hai bản sao hàm~~ — đã gộp một hàm `recalculateRoomRating` ([done/backend/reviews.md](../done/backend/reviews.md)). Còn lại: **job đối soát định kỳ** phát hiện dòng lệch | Sau `ENG-015` (cần hàng đợi) | `PIT-602`; [data-model.md](../../architecture/data-model.md) mục 3.2 |
| API-004 | ~~Thiếu `CHECK`, `DECIMAL(65,30)` rộng~~ — đã `NUMERIC(18,2)` + 4 CHECK, áp lên Supabase, đã thử ghi giá âm bị chặn ([done/backend/db.md](../done/backend/db.md)) | — | — |
| API-005 | ~~`reports` thiếu unique~~ — đã thêm unique + bắt `P2002`, áp lên Supabase ([done/backend/db.md](../done/backend/db.md)). Còn lại: chưa có test tích hợp đua hai connection thật | Khi CI có DB | `rooms.report.ts` |
| API-006 | ~~`Conversation.ownerId` chép lúc tạo từ `Room.ownerId`, không có ràng buộc~~ — code đã đọc chủ phòng qua `room.ownerId` (`src/chat/conversation-parties.ts`), hai truy vấn lọc danh sách cũng đổi sang quan hệ ([done/backend/chat.md](../done/backend/chat.md)). Còn lại: **xoá hẳn cột** `Conversation.ownerId` + rà `chat.gateway.ts` | Khi có tính năng chuyển chủ phòng | `schema.prisma` |
| API-007 | ~~Xoá `Room` là xoá cứng~~ — đã xoá mềm `deletedAt`, lọc khỏi tìm kiếm/chi tiết/danh sách chủ, áp lên Supabase ([done/backend/db.md](../done/backend/db.md)) | — | — |
| API-008 | ~~Không có rate limit~~ — đã thêm `@nestjs/throttler` 6.4.0: 100/phút toàn cục, `login` 10/phút, `forgot-password` 3/phút ([done/backend/infra.md](../done/backend/infra.md)). Còn lại: bộ đếm trong bộ nhớ nên nhiều instance đếm riêng — cần Redis khi scale | Khi deploy nhiều bản | `app.module.ts`, `auth.controller.ts` |
| API-009 | ~~OTP lưu dạng thô, không giới hạn lần thử~~ — đã lưu băm + đếm `attempts` (quá 5 thì vô hiệu), áp lên Supabase ([done/backend/db.md](../done/backend/db.md)) | — | — |

## 3. Ghi chú

- Số dòng file lấy bằng đếm thật (`.split('\n')` sau khi chuẩn hoá CRLF): `rooms.service.ts` nay **84 dòng** sau `ENG-001`; `rooms.ward-names.ts` 857 dòng và `rooms.district-names.ts` 497 dòng là dữ liệu tra cứu địa danh, thân file chỉ có một object literal nên không tính vào trần 500 dòng thiết kế cho code (đã ghi `LIMIT:` ở đầu `rooms.ward-names.ts`). Trần này áp cho code, không áp cho dữ liệu bảng.
- Mã việc ở mục 1 là nguồn cấp số duy nhất (`ENG-`); tài liệu khác chỉ dẫn lại, không tự cấp. Mục 7 của [system-overview.md](../../architecture/system-overview.md) đã dùng đúng các mã này (`ENG-002` đồng bộ migration, `ENG-010` chủ phòng đổi trạng thái).
- Mã `API-003` khác `ENG-008` (gói kiểu dùng chung) vì một cái chạm dữ liệu, một cái chạm gói npm.

