# Mô hình dữ liệu

> **Tóm tắt:** 14 model Prisma (12 bảng nghiệp vụ + 2 bảng phụ trợ) trong một CSDL PostgreSQL `phong_tro_vn`. Mọi đường ghi đi qua `backend/prisma/schema.prisma`; không service nào chép sang kho khác. Trạng thái phòng, số dẫn xuất `avgRating`/`reviewCount`, và các khóa chống trùng là bất biến phải giữ.
> **Đọc khi:** Thêm/sửa model, viết migration, viết truy vấn Prisma, hoặc cần biết bảng nào chịu ràng buộc gì.
> **Không cần đọc nếu:** Chỉ sửa giao diện tĩnh hoặc tài liệu không chạm CSDL.

Nguồn duy nhất: `backend/prisma/schema.prisma` (251 dòng) cùng 7 thư mục migration ở `backend/prisma/migrations/`. Chuỗi kiểu dữ liệu nói ở đây là kiểu Postgres thật trong `migration.sql`, không phải kiểu Prisma.

## 1. Sơ đồ quan hệ

```mermaid
erDiagram
    User ||--o{ Room : owns
    User ||--o{ Review : writes
    User ||--o{ Report : reports
    User ||--o{ SavedRoom : saves
    User ||--o{ Message : sends
    User ||--o{ Conversation : "renter"
    User ||--o{ Notification : receives
    User ||--o| NotificationPreference : has
    User ||--o{ ConversationRead : reads
    Room ||--o{ RoomImage : has
    Room ||--o{ RoomAmenity : has
    Amenity ||--o{ RoomAmenity : tagged
    Room ||--o{ Review : receives
    Room ||--o{ Conversation : about
    Room ||--o{ Report : reported
    Room ||--o{ SavedRoom : saved
    Conversation ||--o{ Message : contains
    Conversation ||--o{ ConversationRead : tracks
```

Sơ đồ bỏ bảng `password_reset_codes`: bảng này không có khóa ngoại, chỉ tra theo `email` dạng chuỗi.

## 2. Bảng theo model

Cột "Khóa": `PK` khóa chính, `UQ` duy nhất, `FK` khóa ngoại. Cột "Xóa": hành vi khi bảng cha bị xóa, lấy từ `ON DELETE` của khóa ngoại trong migration.

| Model | Bảng CSDL | Khóa | Quan hệ | Trường quan trọng | Ràng buộc / bất biến |
|---|---|---|---|---|---|
| `User` | `users` | PK `id` (uuid) · UQ `email` · UQ `googleId` | 1–n `Room` (owner), `Review`, `Report`, `SavedRoom`, `Message`, `Notification`, `ConversationRead`; 2 vai trò trên `Conversation` (`RenterConversations`, `OwnerConversations`); 1–1 `NotificationPreference`; 1–n `UserBlock` (2 chiều: `UserBlocksFrom`, `UserBlocksTo`) | `fullName`, `email`, `passwordHash` (nullable: tài khoản Google), `googleId`, `role` (`Role`, mặc định `RENTER`; `LC-001` đã chốt thêm `capabilities` ở `ENG-009`), `phone`, `avatarUrl`, `isVerified`, `isDeleted`, `bannedAt`, `banReason` | **Hai trạng thái tách nhau** (`BR-REC-002`, migration `20261129000018`): `isDeleted` = người dùng tự xoá, `bannedAt` = admin khoá (`banReason` chỉ admin thấy). Trước đây nút Ban ghi `isDeleted` nên một cột mang hai nghĩa. Ứng dụng lọc `isDeleted: false` khi đọc; `login` từ chối cả hai; gợi ý ở ghép lọc `{ isDeleted: false, bannedAt: null }`. `passwordHash` không xuất hiện trong `select` trả về API |
| `UserBlock` | `user_blocks` | PK `id` · **UQ `(blockerId, blockedId)`** · FK `blockerId`/`blockedId` → `users` (**Cascade**) | n–1 `User` (2 chiều) | `reason`, `createdAt` | **Chặn là quan hệ có hướng nhưng ẩn hai chiều** (`BR-REC-002`): `blockedUserIds()` gom cả "tôi chặn họ" và "họ chặn tôi", vì gợi ý là nơi **hai bên nhìn thấy nhau** — lọc một chiều thì chặn vô nghĩa trên đúng màn cần nó. Unique ở CSDL nên bấm hai lần không tạo hai dòng. Bỏ chặn xoá thật (không phải chứng từ nghiệp vụ) |
| `Room` | `rooms` | PK `id` (uuid) · FK `ownerId` → `users` (`ON DELETE RESTRICT`) | n–1 `User`; 1–n `RoomImage`, `RoomAmenity`, `Review`, `Conversation`, `Report`, `SavedRoom` | `title`, `type` (chuỗi tự do; đã chốt chuyển enum ở `API-002`), `price`, `electricityCost`, `waterCost`, `deposit` (đều `DECIMAL(65,30) NOT NULL`; đưa về `NUMERIC(18,2)` + `CHECK >= 0` ở `API-004` theo `LC-006`/`ADR-018`), `minStay` (chuỗi, mặc định `''`), `rule`, `address`, `lat`/`lng` (`DOUBLE PRECISION` nullable), `area`/`floor` (`INTEGER`), `status` (`RoomStatus`, mặc định `AVAILABLE`), `avgRating`, `reviewCount`, `viewCount` | Bốn cột tiền dùng `Decimal(65,30)`, hệ số 30 — `LC-006`/`ADR-018` đã chốt đưa về `NUMERIC(18,2)` + `CHECK >= 0` (`API-004`). `type` dùng trong code: `room`, `shared`, `house`, `apartment`, `mini`, `service` (`price-estimator.service.ts`) |
| `RoomImage` | `room_images` | PK `id` · FK `roomId` → `rooms` (**Cascade**) | n–1 `Room` | `url`, `hash`, `contentHash`, `isPrimary`, `exifTakenAt`, `exifLat`, `exifLng`, `exifMissing` | **`contentHash` (sha256 nội dung gốc) mới là thứ dùng để phát hiện ảnh trùng** (`BR-FRAUD-011`) — `hash` chỉ là ETag Cloudinary, sinh trên bản **đã nén** nên ảnh cắt lại sẽ có ETag mới và lọt kiểm trùng. `exifMissing`/`exif*` đã nối vào đường ghi (`ENG-024`): cờ đi từ `POST /upload/images` → `imageExifMissing` → cột này, và `analyzePhotoSignals()` chấm điểm gian lận từ đó. **Ảnh cũ có `exifMissing = false` mặc định nên không tham gia luật mới** — backfill vô ích vì ảnh trên CDN đã `strip_metadata`. `isPrimary` không có ràng buộc "đúng một ảnh chính". `exifLat`/`exifLng` **không** trả ra API công khai: mọi chỗ trả ảnh dùng `PUBLIC_ROOM_IMAGES` (`rooms/rooms.image-select.ts`) |
| `Amenity` | `amenities` | PK `id` · UQ `name` | 1–n `RoomAmenity` | `name`, `icon`, `value` | Danh mục dùng chung; `value` là chuỗi dùng để lọc tìm kiếm (`rooms.search.ts` `searchRooms` lọc `amenity.value`) |
| `RoomAmenity` | `room_amenities` | PK kép `(roomId, amenityId)` · FK `roomId` (**Cascade**), FK `amenityId` (RESTRICT) | n–n `Room` × `Amenity` | — | `rooms.write.ts` `updateRoom` xóa hết rồi tạo lại (`deleteMany: {}`) — không có lịch sử |
| `Review` | `reviews` | PK `id` · FK `roomId` (**Cascade**), FK `reviewerId` (RESTRICT) · **UQ `(roomId, reviewerId)`** | n–1 `Room`, `User` | `rating` (1–5, DTO `@Min(1) @Max(5)`), `cleanRating`, `securityRating`, `locationRating`, `landlordRating` (mặc định 0), `comment`, `sentiment`, `isVerified`, `rentalVerification` (`CONTACTED`/`LANDLORD_CONFIRMED`/`BOTH_CONFIRMED`), `landlordConfirmedAt`, `renterConfirmedAt`, `revokedAt`, `revokedReason`, `ipAddress` | `isVerified` là **công tắc hiển thị**: chỉ review `isVerified = true` xuất hiện trong danh sách và `avgRating`. `rentalVerification` là mức "đã thuê" (`BR-TRUST-001…003`, `LC-007`): chỉ mức 2–3 **và** `revokedAt IS NULL` mới có huy hiệu. Cột `rentalVerified` boolean cũ đã xoá (migration `20261129000002`). `ipAddress` là dữ liệu cá nhân, xem [BR-DATA-002](../business-rules.md) |
| `Conversation` | `conversations` | PK `id` · FK `roomId` (**Cascade**), FK `renterId` (RESTRICT) · **UQ `(roomId, renterId)`** | n–1 `Room`, `User`; 1–n `Message`, `ConversationRead` | `roomId`, `renterId`, `createdAt` | **Không còn cột `ownerId`** (`API-006`, migration `20261128000010`): chủ phòng suy từ `room.ownerId` qua quan hệ nên phòng đổi chủ thì chủ mới thấy hội thoại và chủ cũ không. API vẫn trả `owner`/`ownerId` ở cấp hội thoại (`toConversationResponse`) để web không phải đổi |
| `Message` | `messages` | PK `id` · FK `conversationId` (**Cascade**), FK `senderId` (RESTRICT) | n–1 `Conversation`, `User` | `content`, `sentAt` | Không có `updatedAt` và không có cờ thu hồi; tin đã gửi là chứng từ không sửa (nguyên tắc N4) |
| `Report` | `reports` | PK `id` · FK `roomId` (**Cascade**), FK `reporterId` (RESTRICT) | n–1 `Room`, `User` | `reason`, `status` (`TEXT`, mặc định `'pending'`; đã chốt chuyển enum ở `API-002`) | `status` là chuỗi tự do; chặn trùng ở tầng ứng dụng (`rooms.report.ts` `reportRoom` dùng `findFirst`), **không** có unique ở CSDL (`API-005`) |
| `SavedRoom` | `saved_rooms` | PK kép `(userId, roomId)` · FK `roomId` (**Cascade**), FK `userId` (RESTRICT) | n–n `User` × `Room` | `savedAt` | Ghim qua khóa chính kép: lưu hai lần là idempotent (`users.service.ts` `saveRoom` dùng `upsert`) |
| `ConversationRead` | `conversation_reads` | PK kép `(conversationId, userId)` · FK cả hai (**Cascade**) | n–1 `Conversation`, `User` | `lastReadAt` | Cặp `(hội thoại, người)` là duy nhất; số tin chưa đọc = đếm tin `senderId != userId` với `sentAt > lastReadAt` (`chat.service.ts` `getConversations`) |
| `Notification` | `notifications` | PK `id` · FK `userId` (**Cascade**) | n–1 `User` | `type` (chuỗi tự do; đã chốt chuyển enum ở `API-002`), `title`, `content`, `link`, `isRead`, `index (userId, isRead, createdAt)` | `type` chưa enum. Giá trị đang dùng: `NEW_MESSAGE`, `NEW_REVIEW`, `REVIEW_FLAGGED_FRAUD`, `SAVED_ROOM`, `ROOM_HIDDEN_FRAUD`, `ROOM_PENDING_FRAUD`, `ROOM_APPROVED_FRAUD` |
| `NotificationPreference` | `notification_preferences` | PK `userId` (1–1) · FK `userId` (**Cascade**) | 1–1 `User` | `newMessage`, `savedListing`, `newReview`, `priceAlert` (đều `BOOLEAN DEFAULT true`), `updatedAt` | Bản ghi được tạo lười bằng `upsert` (`notifications.service.ts` `getPreferences`). **Cờ chưa được đọc ở bất kỳ đâu**: `NotificationsService.create` ghi thông báo bất kể cờ — chưa code cổng kiểm cờ |
| `PasswordResetCode` | `password_reset_codes` | PK `id` · `index (email)` | — (không khóa ngoại) | `email`, `codeHash` (băm bcrypt của OTP 6 số), `attempts`, `expiresAt`, `used`, `createdAt` | Mã dùng một lần; sai quá 5 lần thì vô hiệu (`API-009`). Mã cũ bị vô hiệu khi xin mã mới |
| `MeterReading` | `meter_readings` | PK `id` · UQ `(roomId, kind, period)` · FK `roomId` (**Cascade**) · `CHECK current >= previous`, `CHECK unitPrice >= 0` | n–1 `Room` | `kind` (`ELECTRICITY` \| `WATER`), `period` (ngày 1 tháng, UTC), `previous`, `current`, `unitPrice` (chép lại mỗi lần ghi), `note` | `FR-LEASE-003` bản gọn: chỉ số gắn **phòng** chứ chưa gắn hợp đồng. Tiêu thụ = `current − previous`; tiền = tiêu thụ × `unitPrice` |
| `FraudScore` | `fraud_scores` | PK `id` · FK `roomId` **hoặc** `reviewId` (**Cascade**) · `CHECK` đúng một trong hai · `CHECK score 0…100` | n–1 `Room`, `Review` | `score`, `action`, `details` (`JSONB`), `reasons` (`TEXT[]`), `createdAt` | `ENG-016`: lưu kết quả chấm để admin đọc bản mới nhất thay vì chấm lại toàn bộ. Mỗi lần chấm sinh một dòng, chưa có job dọn || `LeaseContract` | `lease_contracts` | PK `id` · UQ `(roomId, renterId, startDate)` · FK `roomId`/`landlordId`/`renterId` (RESTRICT) · `CHECK` tiền ≥ 0, `months ≥ 1`, `endDate > startDate`, cọc ≤ thuê × tháng, hai bên khác nhau | n–1 `Room`, `User` ×2; 1–n `LeaseAmendment` | `status` (`DRAFT`\|`SIGNED`\|`ENDED`), `startDate`, `endDate`, `months`, `monthlyRent`, `deposit`, `electricityCost`, `waterCost`, `waterChargeType`, `occupants`, `terms` (`JSONB`), `signedAt`, `signedByLandlordAt`, `signedByRenterAt` | `FR-LEASE-001`: tiền **chép từ `Room`** lúc tạo (`BR-LEASE-008`); đủ hai bên xác nhận mới `SIGNED` và khoá (`BR-LEASE-004`); nền tảng không giữ tiền (`ADR-019`). `landlordId` chép lại có chủ ý — hợp đồng đã ký phải giữ đúng người ký, khác `Conversation` (chủ suy từ phòng) |
| `LeaseAmendment` | `lease_amendments` | PK `id` · FK `contractId` (**Cascade**) | n–1 `LeaseContract` | `changes` (`JSONB`), `reason`, `createdAt` | `BR-LEASE-004`: hợp đồng đã ký không sửa; mọi thay đổi đi qua phụ lục, bản gốc giữ nguyên |
| `UtilityInvoice` | `utility_invoices` | PK `id` · UQ `(leaseId, period)` · FK `leaseId` (**Cascade**) · `CHECK` tiền ≥ 0 | n–1 `LeaseContract` | `period`, `electricityAmount`, `waterAmount`, `totalAmount`, `renterConfirmedAt`, `landlordConfirmedAt`, `note` | `FR-LEASE-003`: tiền tính từ `meter_readings` của đúng hợp đồng/tháng. `ADR-019`: hai mốc xác nhận là **ghi nhận hai bên đã đối chiếu**, không phải bằng chứng thanh toán. Đủ hai bên thì không tính lại |
| `Dispute` | `disputes` | PK `id` · FK `roomId` (**SetNull**), `openedById` (RESTRICT), `againstUserId` (**SetNull**), `resolvedById` (**SetNull**) · `CHECK` không tự khiếu nại mình | n–1 `Room`, `User` ×3; 1–n `DisputeEvent` | `category` (enum), `description`, `evidenceUrls` (`TEXT[]`), `status` (`OPEN`/`IN_REVIEW`/`RESOLVED`/`DISMISSED`), `dueAt`, `resolution`, `resolutionBasis`, `resolvedAt` | `FR-TRUST-001`: `dueAt` = lúc mở + 48 giờ (`BR-TRUST-007`), quá hạn chỉ đánh cờ chứ **không tự đóng**. Kết luận **và** căn cứ bắt buộc ≥ 20 ký tự (`BR-TRUST-008`). **Không có endpoint xoá** (`BR-TRUST-009`). `roomId` để `SetNull` vì tin bị xoá thì khiếu nại vẫn phải còn |
| `DisputeEvent` | `dispute_events` | PK `id` · FK `disputeId` (**Cascade**) | n–1 `Dispute` | `actorId`, `fromStatus`, `toStatus`, `note`, `createdAt` | `BR-TRUST-009` + `BR-ADMIN-005`: nhật ký ai đổi trạng thái, khi nào, từ đâu sang đâu. Dòng đầu tiên (`null → OPEN`) ghi ngay khi mở |
| `LandlordTrustScore` | `landlord_trust_scores` | PK `id` · FK `landlordId` (**Cascade**) · `CHECK` điểm 0…100 và các số đếm ≥ 0 | n–1 `User` | `score`, `components` (`JSONB` — lý do từng thành phần), `sampleSize`, `reviewCount`, `verifiedReviewCount`, `avgRating`, `medianResponseHours`, `hiddenRoomCount`, `upheldDisputeCount`, `modelVersion`, `computedAt` | `FR-TRUST-003`: mỗi lần tính sinh **một dòng** (lịch sử, không ghi đè) để đổi công thức còn đối chiếu. `BR-TRUST-004` trọng số công khai ở `trust.config.ts`; `BR-TRUST-005` chỉ đếm khiếu nại **đã kết luận**; `BR-TRUST-006` dưới 3 mẫu thì **không trả `score`** |
| `VerificationCode` | `verification_codes` | PK `id` · FK `userId` (**Cascade**) · UQ một phần `(userId, purpose)` khi `usedAt IS NULL` · `CHECK` attempts ≥ 0 | n–1 `User` | `purpose` (`ACCOUNT_VERIFICATION`), `codeHash` (**băm bcrypt**), `attempts`, `expiresAt`, `usedAt` | `ENG-039`: bật `User.isVerified` để mở hạn mức 10 tin (`BR-ROOM-012`). Mã **không lưu thô** (cùng nguyên tắc `API-009`); tối đa 5 lần thử rồi vô hiệu; unique một phần bảo đảm mỗi mục đích chỉ một mã còn sống |
| `RoomCostItem` | `room_cost_items` | PK `id` · FK `roomId` (**Cascade**) · `CHECK` amount ≥ 0 · `CHECK` `ONE_TIME` chỉ đi với `OTHER` | n–1 `Room` | `kind` (enum 8 loại), `amount` (`NUMERIC(18,2)`), `unit` (enum 5 đơn vị), `note` | `FR-MONEY-001`: **cột `unit` là cốt lõi** — biết khoản nào cộng thẳng ( `PER_MONTH`/`PER_PERSON`) và khoản nào phải nhân mức dùng (`PER_KWH`/`PER_M3`) trước. `BR-MONEY-008` khoản `ONE_TIME` **không** vào tổng tháng. Tổng luôn trả **khoảng** 3 mức (`BR-MONEY-007`) |
| `PriceEstimate` | `price_estimates` | PK `id` · FK `roomId` (**Cascade**) · `CHECK` giá ≥ 0 · `CHECK` level hợp lệ | n–1 `Room` | `estimatedPrice`, `minPrice`, `maxPrice`, `level` (`low`/`fair`/`high`/`very_high`), `sampleSize`, `modelVersion`, `computedAt` | `FR-PRICE-004`: mỗi lần tính sinh một dòng (lịch sử). `BR-PRICE-010` **dưới 5 mẫu thì không hiện huy hiệu** nên phải lưu `sampleSize`, không chỉ lưu nhãn; `BR-PRICE-009` nhãn kèm số mẫu + ngày + câu miễn trừ |
| `MoveInReport` | `move_in_reports` | PK `id` · FK `leaseId` **UQ** (**Cascade**) | 1–1 `LeaseContract`; 1–n `MoveInItem` | `electricityReading`, `waterReading`, `note`, `landlordConfirmedAt`, `renterConfirmedAt`, `completedAt` | `FR-LEASE-002`: biên bản **duy nhất trong chứng từ để trừ cọc** (`BR-LEASE-005`). `completedAt` chỉ có khi **cả hai** xác nhận; sau đó **khoá**, không sửa |
| `MoveInItem` | `move_in_items` | PK `id` · FK `reportId` (**Cascade**) | n–1 `MoveInReport` | `area`, `condition` (`GOOD`/`MINOR_WEAR`/`DAMAGED`), `imageUrls`, `note` | `BR-LEASE-009`: điều kiện `DAMAGED`/`MINOR_WEAR` **bắt buộc có ảnh** — hư hỏng mà không có ảnh là lời nói suông. Ghi từng khu vực thay vì "cả phòng tốt" để còn đối chiếu khi tranh chấp |
| `LeaseSettlement` | `lease_settlements` | PK `id` · FK `leaseId` **UQ** (**Cascade**) · `CHECK` tiền ≥ 0 | 1–1 `LeaseContract` | `depositHeld`, `unpaidUtilities`, `damages` (`JSONB`), `damageTotal`, `refundAmount`, `status` (`DRAFT`/`CONFIRMED`/`DISPUTED`), `landlordConfirmedAt`, `renterConfirmedAt`, `completedAt` | `FR-LEASE-005`: `refundAmount` **không bao giờ âm** — vượt cọc thì trả `0` (số còn nợ tính ở service, không có cột để khỏi thành "số âm"). `BR-LEASE-003` tiền tính ở server; `BR-LEASE-005` mỗi mục `damages` **phải khớp** một dòng `move_in_items` (ràng buộc ở service, `damages` là JSONB nên CSDL không bảo đảm được); `BR-LEASE-013` còn khiếu nại mở thì chưa chốt |
| `MaintenanceTicket` | `maintenance_tickets` | PK `id` · FK `leaseId` (**Cascade**), `openedById` (RESTRICT) | n–1 `LeaseContract`, `User`; 1–n `TicketEvent` | `title`, `description`, `imageUrls`, `severity` (`LOW`/`NORMAL`/`URGENT`), `status` (`OPEN`/`ACKED`/`IN_PROGRESS`/`DONE`/`DISPUTED`), `dueAt`, `scheduledFor`, `resolvedAt` | `FR-LEASE-004`: **chỉ `URGENT` mới có `dueAt`** = lúc mở + 24 giờ (`BR-LEASE-012`). Chỉ người thuê mở (chủ tự mở thì hạn thành trò tự chấm); chỉ chủ đánh dấu `ACKED`/`IN_PROGRESS`/`DONE` |
| `TicketEvent` | `ticket_events` | PK `id` · FK `ticketId` (**Cascade**) | n–1 `MaintenanceTicket` | `actorId`, `fromStatus`, `toStatus`, `note`, `createdAt` | `BR-LEASE-011`: nhật ký ai đổi trạng thái, khi nào, từ đâu sang đâu. Không có đường xoá phiếu hay xoá nhật ký |
| `ReviewQuestion` | `review_questions` | PK `id` · FK `reviewId` (**Cascade**), `authorId` (**Cascade**) · `CHECK` nội dung ≥ 5 ký tự | n–1 `Review`, `User`; 1–n `ReviewAnswer` | `content`, `status` (`PENDING`/`APPROVED`/`REJECTED`), `moderatedAt`, `moderatedById` | `FR-REVIEW-011`: `BR-REVIEW-013` mặc định `PENDING`, **chỉ hiện khi `APPROVED`**. `BR-REVIEW-012` chặn số điện thoại và giá trong nội dung (kiểm ở `containsContactInfo`) |
| `ReviewAnswer` | `review_answers` | PK `id` · FK `questionId` (**Cascade**), `authorId` (**Cascade**) | n–1 `ReviewQuestion`, `User` | `content`, `status`, `moderatedAt`, `moderatedById` | Như `ReviewQuestion`: qua kiểm duyệt. Chỉ người viết đánh giá hoặc chủ phòng được trả lời |
| `RoommateProfile` | `roommate_profiles` | PK `id` · FK `userId` **UQ** (**Cascade**) · `CHECK` budgetMax ≥ budgetMin ≥ 0 | 1–1 `User` | `gender`, `schedule`, `hasPets`, `smokes`, `budgetMin`, `budgetMax`, `districts`, `visible` | `FR-REC-007`: **tách khỏi `users` vì `BR-DATA-010`** — giới tính/giờ giấc/thú nuôi/hút thuốc là dữ liệu nhạy cảm, tách bảng thì đọc `users` không kéo theo. Gợi ý **không** trả các trường này của người khác |
| `RoommateInterest` | `roommate_interests` | PK `id` · FK `fromUserId`/`toUserId` (**Cascade**) · UQ `(fromUserId, toUserId)` · `CHECK` không tự quan tâm mình | n–1 `User` (hai chiều) | `fromUserId`, `toUserId`, `createdAt` | `BR-REC-001`: chỉ khi **cả hai chiều** đều có bản ghi thì mới `matched` — mở chat/xem hồ sơ. Một chiều thì người kia không biết gì |
| `RoommateConversation` | `roommate_conversations` | PK `id` · UQ `pairKey` · FK `userAId`/`userBId` (**Cascade**) · `CHECK userAId <> userBId` | 2 `User` | `pairKey`, `userAId`, `userBId`, `createdAt` | `ENG-036`: `pairKey` = hai `userId` **sắp xếp tăng dần** nối `:` — nhờ vậy một cặp chỉ có **một** cuộc dù ai mở trước. Bảng riêng vì `Conversation` **bắt buộc** có `roomId` (chat theo tin), mà hai người ghép ở ghép không có tin nào làm chủ đề |
| `RoommateMessage` | `roommate_messages` | PK `id` · FK `conversationId`/`senderId` (**Cascade**) | n–1 `RoommateConversation`, `User` | `content`, `sentAt` | `ENG-036`: tối đa 2000 ký tự. Đọc bằng `cursor` chứ không `skip` — tin mới đến liên tục nên `skip` sẽ nhảy lặp tin |
| `SavedSearch` | `saved_searches` | PK `id` · FK `userId` (**Cascade**) · `CHECK` tên không rỗng | n–1 `User` | `name`, `filters` (`JSONB`), `notifyEnabled`, `lastNotifiedAt`, `lastSeenRoomId` | `FR-REC-008`: `BR-REC-003` `lastNotifiedAt` chặn quá **một thông báo/ngày**; `BR-REC-004` job chỉ lấy tin `AVAILABLE`. `filters` chỉ nhận **13 trường** của `SearchRoomDto` (danh sách trắng) — lưu tuỳ ý thì job đọc lên sẽ hỏng im lặng. Tối đa 20 bộ lọc/người |
| `UtilityBenchmark` | `utility_benchmarks` | PK `id` · UQ `(district, kind, period)` · `CHECK` giá > 0 · **`CHECK` `sampleSize >= 30`** | — (**không** FK tới `rooms`/`users`) | `district` (đã chuẩn hoá), `kind` (`ELECTRICITY`/`WATER`), `period` (`YYYY-MM`), `median`, `p25`, `p75`, `sampleSize`, `computedAt` | `FR-MONEY-003`: **`BR-DATA-009` không có khoá ngoại tới `rooms`/`users`** — có là đủ để suy ngược một hộ dùng bao nhiêu điện. `BR-MONEY-011` **chặn ở CSDL** không lưu bản dưới 30 hộ, và code không trả số khi dưới ngưỡng |

## 3. Trạng thái và bất biến

### 3.1 `RoomStatus`

Bốn trạng thái: `AVAILABLE`, `RENTED`, `HIDDEN`, `PENDING`. Ý nghĩa theo code và giao diện:

| Trạng thái | Nghĩa | Ai đặt được | Thấy ở đâu |
|---|---|---|---|
| `AVAILABLE` | Tin đang hiển thị, còn cho thuê | Máy chấm gian lận (điểm < 60), admin, chủ phòng qua giao diện | Kết quả tìm kiếm (`rooms.search.ts` `searchRooms` lọc `status: 'AVAILABLE'`), gợi ý (`recommendation.service.ts` lọc `AVAILABLE`) |
| `PENDING` | Chờ kiểm duyệt (điểm gian lận 60–79) | Máy chấm gian lận (`fake-listing.service.ts`), admin | Màn admin "Chờ kiểm duyệt" |
| `HIDDEN` | Đã ẩn / vi phạm (điểm ≥ 80) | Máy chấm gian lận, admin, **và chủ phòng qua giao diện** | Không xuất hiện ở tìm kiếm; chủ vẫn thấy ở `/dashboard` |
| `RENTED` | Đã cho thuê | Chủ phòng qua giao diện, admin | Chủ vẫn thấy ở `/dashboard`; không xuất hiện ở tìm kiếm |

Quy tắc chuyển trạng thái thực tế trong code:

1. **Máy quyết theo điểm.** `analyzeRoom` đặt `score >= 80 → HIDDEN`, `score >= 60 → PENDING`, còn lại `AVAILABLE`. Ngoại lệ: nếu phòng đang `RENTED` và điểm ra `AVAILABLE` thì giữ `RENTED`. Đây là chỗ duy nhất dùng bảng chuyển trạng thái.
2. **Chủ phòng không tự đặt `status` được** qua `PUT /rooms/:id`: `rooms.write.ts` `updateRoom` bóc `status` khỏi DTO (`const { amenityIds, imageUrls, status: _status, ...rest } = dto`). Muốn đổi trạng thái phải qua `admin.service.ts` `changeRoomStatus`.
3. **Giao diện vẫn gửi `status`** qua cùng `PUT /rooms/:id` (`frontend/src/app/(main)/dashboard/page.tsx`, `toggleStatusMutation` gửi `updateRoom(id, { status })`). Máy chủ bỏ qua nên nút "Ẩn tin", "Hiện tin", "Đánh dấu đã thuê" **không có tác dụng** mà vẫn báo thành công. Đây là lỗi đang chạy, mã `ENG-010` ([docs/progress/todo/backend.md](../progress/todo/backend.md)).
4. **Admin đổi tự do** bốn trạng thái bằng `PUT /admin/rooms/:id/status`, không có kiểm bảng chuyển trạng thái, không có vết người đổi.
5. **Không có trạng thái nào khóa chủ phòng khỏi việc sửa tin.** Chủ sửa một phòng đang `HIDDEN` thì máy chấm lại và có thể trả về `AVAILABLE` — đó là ý đồ ("chỉnh sửa lại tin để hệ thống tự động kiểm tra lại", câu trên thông báo `ROOM_PENDING_FRAUD` đã chốt).

Bảng chuyển trạng thái **đề xuất** (chưa code, ghi mã `BR-ROOM-005`): chủ chỉ được `AVAILABLE ↔ HIDDEN` và `AVAILABLE → RENTED`; `RENTED → AVAILABLE` cần admin; `PENDING` chỉ do máy hoặc admin đổi; `HIDDEN` do máy/admin đặt thì chủ không tự gỡ về `AVAILABLE` mà phải qua kiểm duyệt lại.

### 3.2 Số dẫn xuất `avgRating` / `reviewCount`

Hai cột này là **giá trị dẫn xuất** của bảng `reviews`, không phải nguồn sự thật:

- Công thức thi hành trong code: trung bình `rating` và đếm `id` trên các review có `isVerified = true` của phòng (`reviews.service.ts` `updateRoomRating`, chép nguyên vào `admin.service.ts` `updateRoomRating`).
- Nơi gọi tính lại: tạo review, sửa review, xóa review, admin đổi `isVerified`, và khi luật gian lận làm rơi `isVerified` của nhiều review cùng IP. **Không** tính lại khi admin xóa phòng (không cần) và khi review bị xóa cascade theo phòng.
- Hai bản sao của hàm tính lại là nợ kỹ thuật: sửa công thức phải sửa hai nơi. Gộp một chỗ là việc `API-003` ([docs/progress/todo/backend.md](../progress/todo/backend.md)).
- Bất biến cần giữ: `Room.avgRating = (Σ rating của review isVerified) / reviewCount`, `Room.reviewCount = số review isVerified`. Lệch thì phải có job đối soát — **chưa code**.

### 3.3 Khóa chống trùng

| Khóa | Ở đâu | Thi hành |
|---|---|---|
| `reviews (roomId, reviewerId)` | `schema.prisma` `@@unique` | CSDL, **nhưng index chỉ có trong thư mục migration chưa commit** — xem mục 4 |
| `conversations (roomId, renterId)` | `schema.prisma` `@@unique`, có từ migration `init` | CSDL + ứng dụng (`chat.service.ts` dùng `findUnique` theo khóa ghép rồi mới `create`) |
| `saved_rooms (userId, roomId)` | PK kép | CSDL + ứng dụng (`upsert`) |
| `conversation_reads (conversationId, userId)` | PK kép | CSDL + ứng dụng (`upsert`) |
| `users.email`, `users.googleId` | `@unique` | CSDL |
| `amenities.name` | `@unique` | CSDL |
| Báo cáo `reports (roomId, reporterId)` | **không có ở CSDL** | Ứng dụng `findFirst` rồi mới `create` — hai lần gửi song song tạo hai báo cáo. Đề xuất thêm unique, mã `BR-ROOM-009` |
| Mã đặt lại mật khẩu | không có | Ứng dụng đánh dấu `used` — đề xuất kiểm số lần thử, mã `BR-USER-006` |

### 3.4 Xóa và cascade

Xóa `Room` (`rooms.write.ts` `removeRoom`, gọi cả bởi admin `admin.service.ts` `removeRoom`) là **xóa cứng** và kéo theo, ở tầng CSDL:

- `room_images`, `room_amenities`, `reviews`, `conversations`, `reports`, `saved_rooms` — tất cả `ON DELETE CASCADE` theo `rooms.id`.
- Từ `conversations` lan tiếp: `messages`, `conversation_reads` (`ON DELETE CASCADE`).
- `notifications` **không** cascade theo phòng vì chỉ nối `users`; thông báo cũ trỏ tới `link: /rooms/<id>` trở thành liên kết chết.

Hệ quả nghiệp vụ: xóa một phòng xóa luôn lịch sử chat, đánh giá và báo cáo của phòng đó — không còn chứng từ để đối chiếu. Đây là chỗ đụng nguyên tắc N4 (chứng từ đã ghi không xóa) và luật dữ liệu cá nhân. Đã chốt ở `LC-011` (`ADR-014`): chuyển sang ẩn mềm (`RoomStatus.HIDDEN` + cột `deletedAt`), mã `BR-ROOM-008`, triển khai ở `API-007`.

`User` không xóa cứng trong code; mọi khóa ngoại trỏ `users` khác `conversation_reads`, `notifications`, `notification_preferences` đều `RESTRICT`, nên xóa cứng người dùng sẽ hỏng ở bảng phòng/đánh giá/hội thoại.

## 4. Lệch schema ↔ migration (đã đồng bộ)

Kiểm bằng danh sách thư mục migration đang có (`7` thư mục, đã áp dụng và đối soát không còn sai lệch bởi `npx prisma migrate diff --exit-code` = `0`):

| Thư mục | Việc vừa làm |
|---|---|
| `20260413155856_init` | 10 bảng gốc, enum `Role`, enum `RoomStatus` ba giá trị (`AVAILABLE`, `RENTED`, `HIDDEN`) |
| `20260420142607_add_notifications_and_conversation_reads` | `users.isDeleted`; bảng `notifications`, `notification_preferences`, `conversation_reads`; hai cột thừa `weeklyDigest`, `promotional` |
| `20260424150431_add_rule_to_rooms` | Bỏ `weeklyDigest`, `promotional`; thêm `rooms.rule` |
| `20260425164517_add_cascading_deletes_to_rooms` | Đổi khóa ngoại của `conversations`, `reports`, `saved_rooms` sang `ON DELETE CASCADE` |
| `20260911000000_add_unique_review_per_user_room` | Tạo index duy nhất `reviews_roomId_reviewerId_key` (đã commit) |
| `20261127000001_add_pending_room_status` | Thêm giá trị `PENDING` vào enum `RoomStatus` trong file độc lập (`ALTER TYPE ... ADD VALUE IF NOT EXISTS`) |
| `20261127000002_sync_schema_with_migrations` | Đồng bộ 6 điểm lệch còn lại: `users.passwordHash DROP NOT NULL`, `users.googleId` + unique, `password_reset_codes` + index, `reviews.ipAddress`, `reviews.rentalVerified`, `room_images.hash` |
| `20261129000018_add_user_blocks_and_ban_fields` | `BR-REC-002`: bảng `user_blocks` (UQ cặp chặn + index `blockedId`) và cột `users.bannedAt`/`banReason`. **Viết tay**, không dùng `prisma migrate dev`: lần chạy thử `migrate dev` định sinh thêm ba thay đổi không liên quan và có hại — xoá `roommate_profiles.id` (mất dữ liệu), đổi mọi cột tiền về `DECIMAL(65,30)` (đảo ngược `API-004`), tạo lại index đã tồn tại (lỗi 42P07) |

Đã đóng nợ `ENG-002` / `API-001`: 7 điểm lệch giữa `schema.prisma` và `migrations/` (bao gồm cả `users.passwordHash` nullable so với `init`) đã được đồng bộ hoàn toàn.

## 5. Việc đã chốt

Số `LC-` **chỉ cấp một nơi**: [docs/progress/pending/product.md](../progress/pending/product.md) và [tech.md](../progress/pending/tech.md). Bảng dưới dẫn kết luận đã chốt cho các câu hỏi mô hình dữ liệu:

| Câu hỏi | Số hiệu | Kết luận đã chốt |
|---|---|---|
| Xóa phòng hủy luôn chat/đánh giá: chấp nhận hay đổi sang ẩn mềm? | `LC-011` (product) | Ẩn mềm (`RoomStatus.HIDDEN` + `deletedAt`, `BR-ROOM-008`, `API-007`) để giữ chứng từ |
| `type` phòng (chuỗi) có chuyển thành enum không? | `API-002` (`ADR-014`) | Có; chuyển sang Prisma enum cùng `API-002` |
| `Report.status`, `Notification.type`, `Review.sentiment` thành enum? | `API-002` (`ADR-014`) | Có; chuyển sang Prisma enum để CSDL chặn giá trị lạ |
| Có thêm RLS/multi-schema không? | — (đã chốt `ADR-014`) | Không — một người bán, một CSDL; phân quyền ở tầng service |
