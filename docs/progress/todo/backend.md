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

## 1b. Tính năng theo lộ trình (`FR-`)

Mười tám tính năng trong [features-roadmap.md](../../proposals/features-roadmap.md) chưa có dòng code. Thứ tự dưới đây theo mục "Thứ tự làm" của roadmap; cột "Điều kiện" là điều kiện chặn thật, không phải gợi ý.

| Mã | Việc | Điều kiện | Liên quan |
|---|---|---|---|
| ENG-020 | ~~**`FR-TRUST-002`** Sổ xác minh "đã thuê"~~ — đã thay boolean bằng enum 3 mức, suy từ hợp đồng; sửa lỗi cũ luôn gán `true` ([done/backend/reviews.md](../done/backend/reviews.md)). Còn lại: xoá cột `rentalVerified` cũ, đường thu hồi (`BR-TRUST-003`) | — | `reviews.service.ts` |
| ENG-021 | ~~**`FR-TRUST-001`** Khiếu nại và cam kết thời gian xử lý~~ — đã có `disputes` + `dispute_events`, 5 endpoint, SLA 48 giờ, kết luận bắt buộc có căn cứ ([done/backend/disputes.md](../done/backend/disputes.md)). Còn lại: 2 màn web (`SCR-ADMIN-06`, `SCR-USER-03`), thông báo hai bên khi đóng, báo động tự động khi quá hạn | — | `admin` module |
| ENG-022 | ~~**`FR-TRUST-003`** Uy tín chủ phòng~~ — đã có `landlord_trust_scores` + công thức công khai + 3 endpoint ([done/backend/trust.md](../done/backend/trust.md)). Còn lại: cron job đêm (cần `@nestjs/schedule`), màn `SCR-USER-02` | — | `docs/domains/users/` |
| ENG-023 | ~~**`FR-ROOM-011`** Giới hạn số tin theo mức xác minh~~ — đã có hạn mức cứng 3/10, `GET /rooms/quota`, chặn `409` ([done/backend/rooms-quota.md](../done/backend/rooms-quota.md)). Còn lại: **đường xác minh số điện thoại** (nếu không thì ai cũng bị hạn mức 3), màn `/post` hiện quota | — | `rooms.write.ts` |
| ENG-039 | ~~**Đường xác minh số điện thoại**~~ — đã có xác minh **qua email**: `verification_codes` + 3 endpoint, xác minh xong hạn mức tin từ 3 lên 10 ([done/backend/auth-verification.md](../done/backend/auth-verification.md)). Còn lại: nút xác minh trên web (`/profile`); nếu sau này cần SMS thì thay kênh gửi | — | `auth`, `users` |
| ENG-024 | ~~**`FR-UPLOAD-007`** Kiểm ảnh EXIF và ảnh trùng~~ — đã băm **nội dung gốc** (sha256) thay ETag và chặn ảnh quá nhỏ; nghiêm trọng: ETag cũ sinh trên bản nén nên ảnh cắt lại **lọt** kiểm trùng ([done/backend/upload.md](../done/backend/upload.md)). Còn lại: **đọc EXIF** (cần thư viện — hỏi trước khi thêm gói), thêm hai tín hiệu "thiếu EXIF"/"chụp quá xa" vào trọng số | Khi chủ dự án đồng ý thêm gói EXIF | `upload`, `fraud` |
| ENG-025 | ~~**`FR-MONEY-001` (phần còn lại)** Bảng `room_cost_items`~~ — đã có bảng + `CostUnit` (5 đơn vị) + `GET /rooms/:id/cost-breakdown` trả **khoảng** 3 mức kèm giả định (`BR-MONEY-007`) ([done/backend/rooms-cost.md](../done/backend/rooms-cost.md)). Còn lại: web dùng API mới, form khai khoản cho chủ phòng | — | `docs/proposals/features-roadmap.md` mục 2.1 |
| ENG-026 | ~~**`FR-PRICE-004`** Huy hiệu giá hợp lý~~ — đã có `price_estimates` + `GET /rooms/:id/price-badge`, dưới 5 mẫu thì **ẩn** huy hiệu và nói rõ lý do ([done/backend/analytics-price.md](../done/backend/analytics-price.md)). Còn lại: job tự tính khi tin đổi (cần `@nestjs/schedule`), huy hiệu trong danh sách `/rooms` | — | `analytics/price-estimator.service.ts` |
| ENG-027 | ~~**`FR-MONEY-002`** Cảnh báo giảm giá~~ — đã có `ROOM_PRICE_DROPPED`, báo mọi người đã lưu tin, ngưỡng nhiễu 1%; **đã sửa** lỗi tuỳ chọn thông báo không có tác dụng ([done/backend/price-alert.md](../done/backend/price-alert.md)). Còn lại: màn tuỳ chọn thông báo trên web | — | `notifications` |
| ENG-028 | ~~**`FR-LEASE-002`** Biên bản nhận phòng~~ — đã có `move_in_reports` + `move_in_items` (từng khu vực có ảnh), `assertCanDeductDeposit()` làm cổng cho tất toán ([done/backend/lease-move-in.md](../done/backend/lease-move-in.md)). Còn lại: màn `SCR-MONEY-03`, E2E API | — | `docs/domains/` |
| ENG-029 | ~~**`FR-LEASE-004`** Phiếu sửa chữa~~ — đã có `maintenance_tickets` + `ticket_events`, hạn 24 giờ cho sự cố khẩn, chặn nhảy cóc trạng thái ([done/backend/lease-tickets.md](../done/backend/lease-tickets.md)). Còn lại: 2 màn web, nối `countOverdueTickets` vào điểm uy tín | — | `docs/domains/chat/` |
| ENG-030 | ~~**`FR-LEASE-005`** Tất toán trả phòng~~ — đã có `lease_settlements`, tiền tính ở server, chặn trừ hư hỏng không có trong biên bản, không trả số âm ([done/backend/lease-settlement.md](../done/backend/lease-settlement.md)). Còn lại: màn `SCR-MONEY-05`, ẩn tin sau khi chốt | — | `lease` module |
| ENG-031 | ~~**`FR-MONEY-003`** Chuẩn điện nước theo quận~~ — đã có `utility_benchmarks` (ẩn danh, **không FK** tới `rooms`), `n ≥ 30` chặn cả ở code và CSDL, `extractDistrict()` tách quận từ địa chỉ ([done/backend/utility-benchmark.md](../done/backend/utility-benchmark.md)). Còn lại: job tổng hợp (cần dữ liệu điện nước theo hộ), trang `/prices/[district]` | — | `analytics` |
| ENG-032 | ~~**`FR-SEARCH-001`** Ước lượng thời gian đi làm~~ — đã có `GET /analytics/commute` + lọc `maxCommute` trên `GET /rooms`, luôn trả `isEstimate` + phương pháp ([done/backend/commute.md](../done/backend/commute.md)). Còn lại: bộ lọc trên `/rooms`, nhập nơi làm bằng geocode thay vì dán toạ độ | — | `analytics` |
| ENG-033 | ~~**`FR-SEARCH-002`** Gần trường~~ — đã có cache `poi_schools` + `GET /analytics/schools`, ghi nguồn OpenStreetMap (`BR-SEARCH-003`) ([done/backend/schools.md](../done/backend/schools.md)). Còn lại: lọc `nearSchoolId` trên `GET /rooms`, bộ chọn trường | — | `rooms.search.ts` |
| ENG-034 | ~~**`FR-REC-009`** So sánh 4 phòng~~ — đã có `GET /rooms/compare` + trang `/compare`, báo rõ phòng không còn (`BR-REC-005`) ([done/backend/rooms-compare.md](../done/backend/rooms-compare.md)). Còn lại: nút chọn trên `/rooms`, đánh dấu ô tốt nhất | — | `SCR-ROOM-02` |
| ENG-035 | ~~**`FR-REC-008`** Lưu tìm kiếm và cảnh báo phòng mới~~ — đã có `saved_searches` + job cảnh báo gộp 1 lần/ngày ([done/backend/saved-search.md](../done/backend/saved-search.md)). Còn lại: nút lưu trên `/rooms` (chờ tách `WEB-002`) | — | `recommendation` |
| ENG-036 | ~~**`FR-REC-007`** Ghép ở ghép~~ — đã có `roommate_profiles` + API ghép, gợi ý KHÔNG lộ dữ liệu nhạy cảm (`BR-DATA-010`), chỉ mở khi cả hai quan tâm ([done/backend/roommate.md](../done/backend/roommate.md)). Còn lại: `BR-REC-002` cần model chặn + cột khoá tài khoản (schema chưa có), lọc giới tính, nối chat | — | `recommendation` |
| ENG-037 | ~~**`FR-REVIEW-011`** Hỏi đáp trên đánh giá~~ — đã có `review_questions`/`review_answers`, qua kiểm duyệt, chặn số điện thoại và giá ([done/backend/review-qa.md](../done/backend/review-qa.md)). Còn lại: nối `ReviewQaBlock` vào `/rooms/[id]` (chờ tách `WEB-002`), nối `fraud`, màn admin duyệt | — | `reviews` module |
| ENG-038 | ~~**`FR-ROOM-012`** AI soạn tin từ ảnh~~ — đã có `POST /rooms/draft-from-images` trả **bản nháp** (`fields` gắn `suggested`+`needsConfirmation`, `withheld`, `notice`), **không tạo tin, không lưu ảnh**; giá/cọc/địa chỉ bị vứt và giá lọt vào mô tả bị xoá; AI lỗi thì hạ cấp `aiUsed: false` chứ không 500 ([done/backend/rooms.md](../done/backend/rooms.md)). Còn lại: nút soạn nháp ở `/post/[id]`, kiểm với ảnh + khoá Gemini thật, trang chính sách cho `BR-DATA-011` | — | — |

## 2. Dữ liệu và CSDL (`API`)

| Mã | Việc | Điều kiện | Liên quan |
|---|---|---|---|
| API-002 | ~~Bốn cột chuỗi tự do~~ — đã là enum `RoomType`/`ReportStatus`/`NotificationType`/`Sentiment`, đã áp lên Supabase; kiểu `ReportStatus`/`NotificationType` + nhãn tiếng Việt đã có trong `packages/shared-types` và màn `/admin/reports` dùng chúng. **Đã đóng** ([done/backend/db.md](../done/backend/db.md)) | — | — |
| API-003 | ~~`Room.avgRating` / `reviewCount` tính lại ở hai bản sao hàm~~ — đã gộp một hàm `recalculateRoomRating` ([done/backend/reviews.md](../done/backend/reviews.md)). Còn lại: **job đối soát định kỳ** phát hiện dòng lệch | Sau `ENG-015` (cần hàng đợi) | `PIT-602`; [data-model.md](../../architecture/data-model.md) mục 3.2 |
| API-004 | ~~Thiếu `CHECK`, `DECIMAL(65,30)` rộng~~ — đã `NUMERIC(18,2)` + 4 CHECK, áp lên Supabase, đã thử ghi giá âm bị chặn ([done/backend/db.md](../done/backend/db.md)) | — | — |
| API-005 | ~~`reports` thiếu unique~~ — đã thêm unique + bắt `P2002`, áp lên Supabase ([done/backend/db.md](../done/backend/db.md)). Còn lại: chưa có test tích hợp đua hai connection thật | Khi CI có DB | `rooms.report.ts` |
| API-006 | ~~`Conversation.ownerId` chép lúc tạo từ `Room.ownerId`, không có ràng buộc~~ — **đã xoá hẳn cột** (migration `20261128000010`); chủ phòng suy từ `room.ownerId`, API vẫn trả `owner`/`ownerId` để web không phải đổi. **Đã đóng** ([done/backend/chat.md](../done/backend/chat.md)) | — | — |
| API-007 | ~~Xoá `Room` là xoá cứng~~ — đã xoá mềm `deletedAt`, lọc khỏi tìm kiếm/chi tiết/danh sách chủ, áp lên Supabase ([done/backend/db.md](../done/backend/db.md)) | — | — |
| API-008 | ~~Không có rate limit~~ — đã thêm `@nestjs/throttler` 6.4.0: 100/phút toàn cục, `login` 10/phút, `forgot-password` 3/phút ([done/backend/infra.md](../done/backend/infra.md)). Còn lại: bộ đếm trong bộ nhớ nên nhiều instance đếm riêng — cần Redis khi scale | Khi deploy nhiều bản | `app.module.ts`, `auth.controller.ts` |
| API-009 | ~~OTP lưu dạng thô, không giới hạn lần thử~~ — đã lưu băm + đếm `attempts` (quá 5 thì vô hiệu), áp lên Supabase ([done/backend/db.md](../done/backend/db.md)) | — | — |

## 3. Ghi chú

- Số dòng file lấy bằng đếm thật (`.split('\n')` sau khi chuẩn hoá CRLF): `rooms.service.ts` nay **84 dòng** sau `ENG-001`; `rooms.ward-names.ts` 857 dòng và `rooms.district-names.ts` 497 dòng là dữ liệu tra cứu địa danh, thân file chỉ có một object literal nên không tính vào trần 500 dòng thiết kế cho code (đã ghi `LIMIT:` ở đầu `rooms.ward-names.ts`). Trần này áp cho code, không áp cho dữ liệu bảng.
- Mã việc ở mục 1 là nguồn cấp số duy nhất (`ENG-`); tài liệu khác chỉ dẫn lại, không tự cấp. Mục 7 của [system-overview.md](../../architecture/system-overview.md) đã dùng đúng các mã này (`ENG-002` đồng bộ migration, `ENG-010` chủ phòng đổi trạng thái).
- Mã `API-003` khác `ENG-008` (gói kiểu dùng chung) vì một cái chạm dữ liệu, một cái chạm gói npm.

