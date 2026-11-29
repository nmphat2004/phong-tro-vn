# Quy tắc nghiệp vụ

> **Tóm tắt:** Bất biến mà mọi module phải giữ khi có người thuê thật: không tự duyệt chính mình, một người một đánh giá, điểm gian lận ra trạng thái, giá và tiền là số thập phân, dữ liệu cá nhân không lộ. Mỗi dòng là một mã `BR-<MODULE>-NNN` trỏ tới hàm code đang chạy hoặc ghi rõ `chưa code`.
> **Đọc khi:** Code hoặc review luồng đăng tin, đánh giá, trò chuyện, chấm gian lận, ước lượng giá, tiền thuê, cọc; viết test nghiệm thu.
> **Không cần đọc nếu:** Chỉ sửa giao diện tĩnh hoặc tài liệu không chạm nghiệp vụ.

Dự án **không có SRS** nên không có nguồn văn bản luật bên ngoài. Vì vậy thứ tự ưu tiên là:

1. **Code đang chạy** — hàm ghi ở cột "Thi hành" là nguồn. Luật và code lệch nhau thì luật này phản ánh code, không phải ngược lại.
2. **Luật chưa code** — dòng ghi `chưa code`. Đó là đề xuất, phải qua chủ dự án trước khi thi hành.
3. **Quyết định kiến trúc** — [decisions.md](architecture/decisions.md) giữ lý do.

Quy tắc đổi thì sửa file này cùng lúc với code, trong cùng commit.

## Cách dùng

- **Kiểm ở service chủ dữ liệu**, cùng chỗ với lệnh ghi. Controller và frontend không kiểm thay; giao diện chỉ hiện lỗi backend trả.
- **Mỗi quy tắc đã có code một test** mang mã `AC-<MODULE>-NNN`. Backend hiện đã có nền 23 suite / 158 unit test và 10 test E2E API (`backend/test/app.e2e-spec.ts`), `frontend/` có Playwright (`WEB-003`); phần bao phủ `BR-*` và E2E đủ luồng còn lại theo dõi ở `docs/progress/todo/` (`ENG-003`, `ADR-016`). Cột "Thi hành" chỉ chuyển sang `test` khi đã có test tái hiện đúng vi phạm của quy tắc đó.
- Cột "Module chủ" là module backend chịu trách nhiệm (`backend/src/<module>/`).
- Cột "Thi hành": `chưa code` (chưa có test, có thể chưa có code), `test` (có test), `máy: …` (ràng buộc CSDL hoặc công cụ chặn).

## 1. Nguyên tắc chung

Sáu nguyên tắc dưới đây là khuôn áp cho mọi dòng. Gặp luồng mới chưa có dòng nào: áp nguyên tắc rồi thêm một dòng vào đúng nhóm.

| # | Nguyên tắc | Ví dụ trong dự án |
|---|---|---|
| N1 | **Không vượt cái đã có.** Không trừ quá số hiện có, không gắn quá số đã cấp, không lộ số đếm/giới hạn nhiều hơn thực tế | Điểm gian lận chặn ở 100 (`BR-FRAUD-001`); cọc không vượt 2 tháng tiền thuê (`BR-LEASE-002`) |
| N2 | **Tiền là số thập phân, so bằng số tiền.** Không dùng `float`/`Number` để tính hay so tiền; độ chính xác và đơn vị ghi rõ | Bốn cột tiền của `rooms` là `DECIMAL(65,30)` (`BR-MONEY-001`); `price-estimator.service.ts` ép `Number(r.price)` chỉ để tính ước lượng, không ghi vào phòng |
| N3 | **Người lập không tự duyệt.** Chủ phòng không tự đánh giá phòng mình, không tự báo cáo phòng mình; admin duyệt tin và đánh giá | `reviews.service.ts` chặn tự đánh giá; `rooms.write.ts` `updateRoom` chặn sửa tin người khác; `rooms.report.ts` `reportRoom` chặn tự báo cáo; `admin.service.ts` là nơi duyệt |
| N4 | **Chứng từ đã ghi không sửa, chỉ ẩn hoặc đảo.** Tin nhắn, đánh giá, báo cáo đã phát không sửa nội dung; sai thì ẩn/xoá có vết hoặc tạo bản mới | `messages` không có `updatedAt`; nhưng `reviews.service.ts` `update` cho phép sửa đánh giá — lệch, xem `BR-REVIEW-009` |
| N5 | **Hệ thống không tự quyết thay người** ở việc a tính tiền hoặc gây thiệt hại cho người dùng. Máy chỉ đề xuất, người duyệt | Gian lận `≥ 80` tự ẩn tin (`BR-FRAUD-003`) là ngoại lệ đã chấp nhận; máy **không** được đặt giá thuê (`BR-PRICE-004`) |
| N6 | **Thiếu cấu hình là cấm, không phải "không giới hạn".** Thiếu bí mật/ngưỡng thì dừng, không mặc định nới lỏng | `jwt.strategy.ts` ném lỗi khi thiếu `JWT_SECRET`; `AiService` ném lỗi khi thiếu `GEMINI_API_KEY` (`BR-DATA-005`) |

## 2. Đăng tin và trạng thái phòng

| Mã BR | Quy tắc | Module chủ | Thi hành |
|---|---|---|---|
| `BR-ROOM-001` | Giá thuê, tiền điện, tiền nước, tiền cọc là số không âm, đơn vị đồng Việt Nam; lưu `Decimal`, không lưu chuỗi "3 triệu" | `rooms` | `chưa code`; DTO nhận **chuỗi thập phân** (`@IsDecimal` + `MONEY_DECIMAL_PATTERN`, giá > 0) ở `rooms/dto/room.dto.ts` (cả `CreateRoomDto` và `UpdateRoomDto`), service ghi nguyên chuỗi (`ENG-004`). CSDL chưa có `CHECK` (`API-004`). Xem `BR-MONEY-002` |
| `BR-ROOM-002` | Chỉ người có vai trò `LANDLORD` hoặc `ADMIN` được tạo, sửa, xoá tin; người thuê chỉ được xem, lưu, báo cáo, chat | `rooms` | `chưa code` cho test; code: `rooms.controller.ts` gắn `JwtGuard, LandlordGuard` ở `POST`/`PUT`/`DELETE`, `my-rooms` |
| `BR-ROOM-003` | Chủ phòng chỉ sửa và xoá phòng của chính mình; admin xoá được mọi phòng | `rooms` | `chưa code`; code: `rooms.write.ts` `updateRoom` ném `ForbiddenException` khi `room.ownerId !== ownerId`; `removeRoom` chỉ cho `role === 'ADMIN'` hoặc chủ sở hữu |
| `BR-ROOM-004` | Chủ phòng **không** tự đặt được `status` qua API sửa tin; mọi lần đổi trạng thái phải qua kiểm duyệt (máy chấm gian lận hoặc admin) | `rooms` | `chưa code`; code: `rooms.write.ts` `updateRoom` bóc `status` khỏi DTO trước khi ghi |
| `BR-ROOM-005` | Bảng chuyển trạng thái đề xuất: chủ chỉ được `AVAILABLE ↔ HIDDEN` và `AVAILABLE → RENTED`; `RENTED → AVAILABLE` cần admin; `PENDING` chỉ do máy hoặc admin đặt; `HIDDEN` do máy/admin đặt thì chủ không tự gỡ về `AVAILABLE` | `rooms`, `admin` | chưa code — `admin.service.ts` `changeRoomStatus` ghi trạng thái bất kỳ, không kiểm cặp chuyển |
| `BR-ROOM-006` | Tin đang `PENDING`, `HIDDEN` hoặc `RENTED` không xuất hiện ở tìm kiếm và gợi ý; vẫn hiện ở danh sách của chủ và panel admin | `rooms`, `recommendation` | `chưa code`; code: `rooms.search.ts` `searchRooms` lọc `status: 'AVAILABLE'`; `recommendation.service.ts` lọc `AVAILABLE` |
| `BR-ROOM-007` | Tìm kiếm công khai chỉ đọc; mỗi lần mở chi tiết phòng tăng `viewCount` đúng 1 | `rooms` | `chưa code`; code: `rooms.service.ts` `findOne` gọi `update … viewCount: { increment: 1 }` — gọi lại nhiều lần (F5, bot) cũng tăng, chưa chống trùng |
| `BR-ROOM-008` | Xóa tin là ẩn mềm (`RoomStatus.HIDDEN` + `deletedAt`), giữ nguyên chứng từ (`reviews`, `conversations`, `messages`, `reports`) cho tới hết hạn lưu trữ `LC-010` (`LC-011` đã chốt) | `rooms`, `admin` | chưa code — triển khai ở `API-007`; hiện còn xóa cứng và cascade |
| `BR-ROOM-009` | Một người chỉ báo cáo một phòng một lần; chủ phòng không báo cáo phòng mình; admin không báo cáo | `rooms` | `chưa code`; code: `rooms.report.ts` `reportRoom` chặn chủ sở hữu và chặn trùng bằng `findFirst` (không có unique ở CSDL nên hai lần gửi song song vẫn lọt), `rooms.controller.ts` chặn `ADMIN` |
| `BR-ROOM-010` | Đăng lại hay sửa tin phải chấm lại gian lận; chủ có thể sửa để máy nâng `PENDING`/`HIDDEN` về `AVAILABLE` | `rooms`, `fraud` | `chưa code`; code: `rooms.write.ts` `createRoom`/`updateRoom` gọi `fakeListingService.analyzeRoom(id)` sau khi ghi |
| `BR-ROOM-011` | Kết quả sắp xếp chỉ nhận `newest`, `price_asc`, `price_desc`, `rating`; giá trị khác rơi về `newest`; phân trang mặc định 10, `limit` 1–100, trang ≥ 1, tính `totalPages` | `rooms` | `chưa code`; code: `rooms.search.ts` `searchRooms` tra bảng `orderBy` và rơi về `createdAt desc`; DTO `SearchRoomDto` (`rooms/dto/room.dto.ts`) chỉ gắn `@IsString` cho `sortBy` (không `@IsIn`), có `@Min(1)` cho `page` và `@Min(1) @Max(100)` cho `limit` |
| `BR-ROOM-012` | Giới hạn cứng số tin đang hiển thị (`AVAILABLE`): tối đa 10 tin với tài khoản đã xác minh (`isVerified = true`), 3 tin với tài khoản chưa xác minh; vượt ngưỡng trả `409` (`LC-009` đã chốt) | `rooms`, `users` | chưa code — triển khai ở `FR-ROOM-011` |
| `BR-ROOM-013` | **Máy chỉ đề xuất, người duyệt** (`ADR-012`): mọi trường do AI điền trong bản nháp tin đăng phải mang nhãn "gợi ý" và cờ cần xác nhận; chủ phòng sửa rồi **tự bấm đăng**. Không có đường nào để AI tạo tin, không tự điền rồi lưu | `rooms` | đã code: `rooms.draft.ts` `toRoomDraft()` gắn `suggested: true` + `needsConfirmation: true` cho mọi trường; `RoomDraftService.draftFromImages()` **không gọi** `prisma.room.create/update`. E2E `AC-ROOM-041` kiểm số tin không đổi sau khi soạn nháp |
| `BR-SEARCH-004` | Lọc "gần trường" chỉ trả tin **có toạ độ** nằm trong bán kính đã chọn; tin thiếu toạ độ **bị loại**, không được coi là đạt. Trường không có trong cache thì trả `400`, không lặng lẽ bỏ bộ lọc | `rooms` | đã code (`ENG-033`): `rooms/rooms.school-filter.ts` `isNearSchool()` trả `false` khi `lat`/`lng` là `null`; `resolveSchool()` ném `BadRequestException` khi `osmId` không có trong `poi_schools`. Bán kính mặc định 3 km, chặn trên 20 km. E2E `AC-SEARCH-010…014` |
| `BR-ROOM-014` | AI **không được đoán giá** (thuê, cọc, điện, nước) và **không được đoán địa chỉ**; giá/số điện thoại lọt vào tiêu đề hay mô tả do AI viết cũng bị xoá | `rooms` | đã code: `FORBIDDEN_DRAFT_FIELDS` (`price`/`address`/`deposit`) bị vứt khỏi kết quả và trả về trong `withheld` kèm lý do; `stripForbiddenMentions()` xoá giá/số điện thoại khỏi tiêu đề + mô tả; prompt có ràng buộc tương ứng. Test `AC-ROOM-028/029/042` |

## 3. Đánh giá

| Mã BR | Quy tắc | Module chủ | Thi hành |
|---|---|---|---|
| `BR-REVIEW-001` | Chủ phòng không đánh giá phòng của chính mình | `reviews` | `chưa code`; code: `reviews.service.ts` `create` ném `ForbiddenException` khi `room.ownerId === reviewerId`; `checkReviewEligibility` trả `eligible: false` |
| `BR-REVIEW-002` | Một người một đánh giá cho mỗi phòng; đã có thì không tạo thêm, không sửa thành đánh giá thứ hai | `reviews` | `chưa code`; code: `reviews.service.ts` `create` chặn `BadRequestException`; CSDL có `@@unique([roomId, reviewerId])` trong migration đã commit `20260911000000_add_unique_review_per_user_room` (`ENG-002` đã đóng) |
| `BR-REVIEW-003` | Chỉ người đã có hội thoại với chủ phòng về đúng phòng đó (`Conversation` với `renterId = người đánh giá`, đúng `roomId`) mới được đánh giá | `reviews`, `chat` | `chưa code`; code: `reviews.service.ts` `create`/`checkReviewEligibility` tra `conversation.findFirst({ roomId, renterId })` |
| `BR-REVIEW-004` | Điểm đánh giá từ 1 đến 5 cho cả điểm tổng và bốn điểm thành phần (sạch, an ninh, vị trí, chủ nhà) | `reviews` | `chưa code`; DTO `@Min(1) @Max(5)` trên 5 trường (`reviews/dto/review.dto.ts`) |
| `BR-REVIEW-005` | Chỉ đánh giá `isVerified = true` mới hiện ở danh sách công khai và mới vào `avgRating`; review chờ kiểm duyệt không hiện | `reviews` | `chưa code`; code: `reviews.service.ts` `findByRoom` lọc `isVerified: true`, `updateRoomRating` tính trên cùng điều kiện |
| `BR-REVIEW-006` | `Room.avgRating` và `Room.reviewCount` là số dẫn xuất, phải tính lại sau mỗi lần đánh giá thêm/sửa/xoá hoặc đổi `isVerified`; không sửa tay | `reviews`, `admin` | `chưa code`; code: `reviews.service.ts` và `admin.service.ts` mỗi bên có một bản `updateRoomRating` (nợ kỹ thuật `API-003`) |
| `BR-REVIEW-007` | Người viết đánh giá hoặc admin được xoá; người khác không | `reviews` | `chưa code`; code: `reviews.service.ts` `remove` — `role !== 'ADMIN' && review.reviewerId !== userId` thì ném lỗi |
| `BR-REVIEW-008` | Đánh giá bị máy chấm `reject` (điểm ≥ 80) không được lưu; nếu cùng IP có đánh giá `isVerified` trong 24 giờ qua thì các đánh giá đó bị gỡ xác thực và điểm phòng được tính lại | `reviews`, `fraud` | `chưa code`; code: `reviews.service.ts` `create`/`update` — gỡ theo `ipAddress` + `createdAt ≥ now − 24h` |
| `BR-REVIEW-009` | Đánh giá đã đăng là chứng từ: đề xuất **không** cho sửa nội dung, chỉ cho xoá và đăng lại (tính như đánh giá mới, qua lại chấm gian lận và chờ duyệt) | `reviews` | chưa code — hiện `PUT /rooms/:roomId/reviews/:id` cho sửa, `update` chạy lại chấm gian lận và có thể đổi `isVerified`; đụng nguyên tắc N4 |
| `BR-REVIEW-010` | Đánh giá được máy duyệt (`approve`) thì gửi thông báo cho chủ phòng; bị gắn cờ thì gửi thông báo cho người viết | `reviews`, `notifications` | `chưa code`; code: `reviews.service.ts` `create` — `NEW_REVIEW` cho chủ, `REVIEW_FLAGGED_FRAUD` cho người viết |
| `BR-REVIEW-011` | Phân tích cảm xúc là việc phụ: lỗi AI không được làm hỏng việc tạo đánh giá; kết quả chỉ nhận `positive`/`negative`/`neutral` | `reviews`, `analytics` | `chưa code`; code: `reviews.service.ts` `analyzeSentiment` bắt lỗi, kiểm danh sách từ trước khi ghi |

## 4. Trò chuyện

| Mã BR | Quy tắc | Module chủ | Thi hành |
|---|---|---|---|
| `BR-CHAT-001` | Chủ phòng không mở được hội thoại với chính mình | `chat` | `chưa code`; code: `chat.service.ts` `getOrCreateConversation` ném `ForbiddenException` khi `room.ownerId === renterId` |
| `BR-CHAT-002` | Mỗi cặp (phòng, người thuê) chỉ có một hội thoại; mở lại trả hội thoại cũ, không tạo cái mới | `chat` | `máy: conversations_roomId_renterId_key` (từ migration `init`) + code `findUnique` theo `roomId_renterId` trước khi `create` |
| `BR-CHAT-003` | Chỉ hai người trong hội thoại (người thuê, chủ phòng) được đọc tin, gửi tin và đánh dấu đã đọc; người khác nhận lỗi cấm | `chat` | `chưa code`; code: `chat.service.ts` `getMessages`, `saveMessage`, `markConversationAsRead`, `canAccessConversation` so cả `ownerId` và `renterId` |
| `BR-CHAT-004` | Mọi socket phải có access token hợp lệ; thiếu hoặc sai thì ngắt kết nối ngay, không cho vào phòng nào | `chat` | `chưa code`; code: `chat.gateway.ts` `handleConnection` xác thực bằng `JWT_SECRET`, gọi `client.disconnect()` khi không có token |
| `BR-CHAT-005` | Tin nhắn đã gửi không sửa, không xoá nội dung; bảng `messages` không có `updatedAt` | `chat` | `máy: khóa ngoại messages.conversationId CASCADE` (chỉ xoá theo hội thoại) — không có API sửa tin, đúng nguyên tắc N4 |
| `BR-CHAT-006` | Gửi tin thì tạo thông báo `NEW_MESSAGE` cho người nhận; số chưa đọc của chat không cộng trùng với số thông báo chưa đọc | `chat`, `notifications` | `chưa code`; code: `chat.service.ts` `saveMessage` và `getUnreadSummary` — đếm thông báo loại trừ `type: 'NEW_MESSAGE'` |
| `BR-CHAT-007` | Tin chưa đọc = tin của người kia có `sentAt` lớn hơn `lastReadAt`; chưa có bản ghi đọc thì tính từ mốc 0 (đọc hết là cả hội thoại) | `chat` | `chưa code`; code: `chat.service.ts` `getConversations`, `getUnreadSummary` |
| `BR-CHAT-008` | `Conversation.ownerId` phải bằng `Room.ownerId` tại mọi thời điểm | `chat` | `máy: không có` — CSDL không ràng buộc; `ownerId` chỉ chép lúc tạo. Chuyển chủ phòng sẽ làm lệch, chưa có cách sửa |

## 5. Chống gian lận

Ngưỡng chung cho cả hai bộ luật (`fake-listing.service.ts`, `fake-review.service.ts`): tổng điểm chặn ở 100; `< 60` → `approve`; `60–79` → `flag`; `≥ 80` → `reject`. `isSuspicious = score ≥ 60`.

**Tin đăng (6 luật, tổng trọng số tối đa 145 nhưng chặn ở 100):**

| Luật | Trọng số | Điều kiện |
|---|---|---|
| Tuổi tài khoản chủ | 25 / 15 / 0 | Tạo dưới 1 ngày / dưới 7 ngày / còn lại |
| Giá bất thường so với cùng quận + cùng loại | 25 / 10 / 0 | Thấp hơn trung bình > 50% / cao hơn > 100% / còn lại; cần ≥ 3 phòng mẫu, diện tích trong 70–130% |
| Thiếu thông tin | cộng tối đa 35 | Mô tả rỗng hoặc < 50 ký tự: +10; 0 ảnh: +15; 1 ảnh: +15; 2 ảnh: +8; thiếu toạ độ: +5 |
| Tiêu đề clickbait | 15 / 0 | Chứa `siêu rẻ`, `free`, `miễn phí`, `cực rẻ`, `không tưởng`, `giảm sốc` |
| Đăng dồn dập | 15 / 8 / 0 | Trên 10 / trên 5 / còn lại phòng trong 7 ngày trước tin này |
| Ảnh trùng | 60 / 20 / 15 / 0 | Trùng ảnh với phòng của **chủ khác** / trùng ≥ 3 ảnh của chính mình / trùng 1–2 ảnh của chính mình / không trùng |

**Đánh giá (8 luật):**

| Luật | Trọng số | Điều kiện |
|---|---|---|
| Tuổi tài khoản | 30 / 15 / 0 | Dưới 1 ngày / dưới 7 ngày / còn lại |
| Đánh giá quá sớm sau đăng ký | 25 / 10 / 0 | Dưới 1 giờ / dưới 6 giờ / còn lại |
| Tần suất | 20 / 10 / 0 | ≥ 5 / 3–4 / dưới 3 đánh giá trong 24 giờ |
| Toàn 5 sao | 15 / 0 | Đã có ≥ 3 đánh giá và tất cả đều 5 sao, kể cả đánh giá đang xét |
| Nội dung ngắn | 15 / 10 / 0 | Rỗng / dưới 15 ký tự / còn lại (`BR-FRAUD-006`) |
| Từ khoá seeding | 15 / 0 | 5 sao **và** chứa `tuyệt vời lắm`, `hoàn hảo`, `perfect`, `10/10`, `xuất sắc`, `không chê vào đâu` |
| Chủ tự đánh giá | 50 / 0 | `room.ownerId === reviewerId` |
| Chung IP | 35 / 15 / 0 | Có ≥ 3 / 2 / dưới 2 tài khoản khác gửi đánh giá cùng IP trong 24 giờ |

| Mã BR | Quy tắc | Module chủ | Thi hành |
|---|---|---|---|
| `BR-FRAUD-001` | Tổng điểm gian lận chặn ở 100; điểm ≥ 60 là đáng ngờ (luật đăng dồn dập chỉ là tín hiệu phụ; giới hạn cứng số tin theo `BR-ROOM-012`, `LC-009`) | `fraud` | `chưa code`; code: `Math.min(100, score)` và `isSuspicious: score >= 60` ở cả hai service |
| `BR-FRAUD-002` | Điểm ≥ 80 → `reject`: tin đăng bị ẩn (`HIDDEN`), đánh giá không được lưu | `fraud` | `chưa code`; code: `fake-listing.service.ts` đặt `expectedStatus = 'HIDDEN'`; `reviews.service.ts` ném `BadRequestException` |
| `BR-FRAUD-003` | Điểm 60–79 → `flag`: tin chuyển `PENDING` chờ admin; đánh giá lưu với `isVerified = false` và gửi thông báo cho người viết | `fraud`, `reviews` | `chưa code`; code: `fake-listing.service.ts` `PENDING`; `reviews.service.ts` `isVerified: fraudResult.action === 'approve'` |
| `BR-FRAUD-004` | Điểm dưới 60 → `approve`: tin về `AVAILABLE`, đánh giá `isVerified = true` | `fraud` | `chưa code`; code: hai service, nhánh `approve` |
| `BR-FRAUD-005` | Phòng đang `RENTED` và điểm ra `AVAILABLE` thì giữ `RENTED`; máy không mở lại tin đã cho thuê | `fraud` | `chưa code`; code: `fake-listing.service.ts` — `if room.status === 'RENTED' && expectedStatus === 'AVAILABLE'` |
| `BR-FRAUD-006` | Nội dung đánh giá rỗng phạt 15 điểm, nội dung ngắn (< 15 ký tự) phạt 10 điểm | `fraud` | `test`: `fake-review.service.spec.ts` (`fake-review.service.ts` Rule 5) |
| `BR-FRAUD-007` | Chỉ chủ phòng nhận thông báo đổi trạng thái do gian lận; không gửi lặp cùng một loại thông báo liên tiếp cho cùng phòng | `fraud`, `notifications` | `chưa code`; code: `fake-listing.service.ts` so `latestNotification.type !== targetType` trước khi tạo |
| `BR-FRAUD-008` | Thiếu dữ liệu để chấm (không tìm thấy phòng/người, thiếu quận) thì coi là 0 điểm, không coi là gian lận | `fraud` | `chưa code`; code: `cleanResult()` và `checkPriceAnomaly` trả 0 khi thiếu mẫu hoặc thiếu quận |
| `BR-FRAUD-009` | Trọng số và ngưỡng phải nằm trong một bảng cấu hình đọc được, không viết cứng trong code | `fraud` | đã code: mọi trọng số ở `fraud/fraud.config.ts` (`LISTING_WEIGHTS`, `REVIEW_WEIGHTS`), ngưỡng đọc từ `fraudThresholds()` nên đổi biến môi trường có hiệu lực ngay (`ENG-017`) |
| `BR-FRAUD-010` | Ảnh **thiếu toàn bộ EXIF** bị trừ điểm nhẹ (tín hiệu ảnh chụp màn hình / tải về); ảnh chụp **cách địa chỉ tin trên 50 km** (GPS trong EXIF) bị trừ điểm nhiều hơn. Thiếu dữ liệu thì 0 điểm, không coi là gian lận (`BR-FRAUD-008`) | `fraud`, `upload` | đã code (`ENG-024`): `fraud/photo-signals.ts` `analyzePhotoSignals()` nối vào Rule 7 của `fake-listing.service.ts`; trọng số `exifMissing: 8`, `photoFarFromRoom: 20` ở `fraud.config.ts`. Chỉ phạt `exifMissing` khi **không ảnh nào** có EXIF — một ảnh có EXIF là đủ chứng minh chủ phòng có ảnh chụp thật. Cờ `exifMissing` đi từ `POST /upload/images` → `POST /rooms` (`imageExifMissing`) → cột `room_images.exifMissing`. Test `AC-FRAUD-020…026` |
| `BR-FRAUD-011` | Phát hiện ảnh trùng phải băm **nội dung gốc**, không dùng ETag của CDN (ETag sinh trên bản đã nén nên ảnh cắt lại vẫn lọt) | `upload`, `fraud` | đã code: `UploadService` băm sha256 trước khi upload; `POST /upload/images` trả `contentHashes`; web gửi lại qua `imageContentHashes` → `room_images.contentHash`; luật trùng so `contentHash`. Test `AC-IMGHASH-001…003` |

## 6. Ước lượng giá

| Mã BR | Quy tắc | Module chủ | Thi hành |
|---|---|---|---|
| `BR-PRICE-001` | Hồi quy chỉ chạy khi có ≥ 5 mẫu cùng quận và cùng loại (nếu thiếu thì lấy cùng loại toàn thành phố); dưới ngưỡng dùng bộ hệ số mặc định theo loại phòng | `analytics` | `chưa code`; code: `price-estimator.service.ts` `estimate`/`getTrainingData` |
| `BR-PRICE-002` | Loại mẫu ngoại lệ bằng IQR: bỏ giá nằm ngoài `[Q1 − 1,5·IQR, Q3 + 1,5·IQR]`; dưới 4 mẫu thì giữ nguyên | `analytics` | `chưa code`; code: `removeOutliers` |
| `BR-PRICE-003` | Khi đã hồi quy, AI chỉ được điều chỉnh trong ±30% quanh giá hồi quy, trọng số AI 50% nếu không khớp quận, 30% nếu 5–9 mẫu, 20% nếu ≥ 10 mẫu | `analytics` | `chưa code`; code: `estimate` — `maxAdjusted = estimated * 1.3`, `minAdjusted = estimated * 0.7` |
| `BR-PRICE-004` | Khi thiếu mẫu, giá đề xuất vẫn phải nằm trong một biên tin cậy; hiện AI được đặt giá tự do (chỉ chặn 500.000–50.000.000), **vi phạm N5** | `analytics` | chưa code — cần thêm trần ±30% so với hệ số mặc định; xem `ADR-013` |
| `BR-PRICE-005` | Giá ước tính luôn nằm trong 500.000–50.000.000 đồng/tháng, chặn cả trước và sau khi AI điều chỉnh | `analytics` | `chưa code`; code: hai lần `Math.max(500_000, Math.min(50_000_000, estimated))` |
| `BR-PRICE-006` | Khoảng đề xuất là −15% / +15% quanh giá ước tính; phân loại giá hiện tại: dưới −15% là `low`, −15%…15% là `fair`, 16%…30% là `high`, trên 30% là `very_high` | `analytics` | `chưa code`; code: `minPrice = estimated * 0.85`, `maxPrice = estimated * 1.15`, nhánh `percentageDiff` |
| `BR-PRICE-007` | Ước lượng giá chỉ để gợi ý; không ghi đè `Room.price` và không chặn chủ phòng đăng giá khác | `analytics`, `rooms` | `chưa code`; code: `rooms.service.ts` không gọi dịch vụ ước lượng khi tạo/sửa tin |
| `BR-PRICE-008` | Loại `shared` (ký túc xá/ở ghép) tính giá theo giường, diện tích tác động chặn ở 15 m² | `analytics` | `chưa code`; code: `effectiveArea = type === 'shared' ? Math.min(area, 15) : area` |
| `BR-PRICE-009` | Kết quả ước lượng giá và huy hiệu giá hợp lý luôn kèm câu miễn trừ ("đây là ước lượng tham khảo từ dữ liệu tin đăng, không phải định giá chính thức"), số mẫu `n=<số>` và phương pháp; không hiện xác suất hay cam kết đúng; ẩn huy hiệu khi `< 5` mẫu (`LC-012` đã chốt) | `analytics` | chưa code — triển khai ở `FR-PRICE-004` |

## 7. Người dùng và tài khoản

| Mã BR | Quy tắc | Module chủ | Thi hành |
|---|---|---|---|
| `BR-USER-001` | Người dùng tự đổi được vai trò chỉ giữa `RENTER` và `LANDLORD`; không bao giờ tự lên `ADMIN` | `users` | `chưa code`; code: `users.service.ts` `update` ném `BadRequestException` khi `role` khác hai giá trị đó |
| `BR-USER-002` | Đăng ký công khai **không** được tự chọn `ADMIN` | `auth` | chưa code — `RegisterDto` dùng `@IsEnum(Role)` nên nhận cả `ADMIN`; đây là lỗ hổng cần sửa ngay, chưa có mã việc riêng |
| `BR-USER-003` | Mật khẩu tối thiểu 6 ký tự khi đăng ký; đổi mật khẩu bắt buộc mật khẩu hiện tại đúng và mật khẩu mới khác mật khẩu cũ | `auth`, `users` | `chưa code`; DTO `@MinLength(6)`; `users.service.ts` `changePassword` so bcrypt hai lần |
| `BR-USER-004` | Mật khẩu chỉ lưu dạng băm (bcrypt, 10 vòng), không bao giờ trả về API | `auth`, `users` | `chưa code`; `userService.create` băm; `login`/`googleLogin` bóc `passwordHash` khỏi kết quả; các `select` không lấy cột này |
| `BR-USER-005` | Quên mật khẩu **không** tiết lộ email có tồn tại hay không; phản hồi luôn cùng một câu | `auth` | `chưa code`; code: `auth.service.ts` `forgotPassword` — mọi nhánh trả `"Nếu email tồn tại, mã xác nhận đã được gửi."` |
| `BR-USER-006` | Mã đặt lại mật khẩu 6 số: hiệu lực 10 phút, dùng một lần, xin mã mới thì mã cũ mất hiệu lực, có giới hạn số lần thử | `auth` | chưa code — ba điều đầu có (`expiresAt = now + 10 phút`, `used = true`, `updateMany` vô hiệu mã cũ); **không** có đếm số lần thử, cho phép dò 10⁶ mã |
| `BR-USER-007` | Khoá tài khoản = `isDeleted = true` (xóa mềm); người bị khoá không đăng nhập được, kể cả qua Google; không khoá được tài khoản `ADMIN` | `users`, `admin` | `chưa code`; code: `auth.service.ts` `login`/`googleLogin` chặn `isDeleted`; `admin.service.ts` `toggleUserBan` chặn `role === 'ADMIN'` |
| `BR-USER-008` | Tài khoản tạo bằng Google không có mật khẩu; tài khoản này đổi mật khẩu phải đi qua luồng quên mật khẩu | `auth` | `chưa code`; `users.service.ts` `changePassword` ném `UnauthorizedException` khi `passwordHash` rỗng |
| `BR-USER-009` | Access token sống 15 phút, refresh 7 ngày; vai trò lấy từ token có thể cũ tối đa 15 phút | `auth` | `chưa code`; `auth.service.ts` `generateTokens`; `jwt.strategy.ts` `validate` trả `role` từ payload |
| `BR-USER-010` | Hai tài khoản cùng email không tồn tại; liên kết Google với tài khoản email sẵn có thì gắn `googleId`, không tạo bản ghi mới | `auth` | `máy: users_email_key, users_googleId_key` + code `auth.service.ts` `googleLogin` |

## 8. Admin và kiểm duyệt

| Mã BR | Quy tắc | Module chủ | Thi hành |
|---|---|---|---|
| `BR-ADMIN-001` | Mọi endpoint `/admin` cần token hợp lệ **và** vai trò `ADMIN` | `admin` | `chưa code`; code: `admin.controller.ts` bọc `@UseGuards(JwtGuard, AdminGuard)` ở cấp controller; `admin.guard.ts` so `role !== 'ADMIN'` |
| `BR-ADMIN-002` | Admin là người duyệt cuối: đổi trạng thái tin, duyệt/bỏ duyệt đánh giá, xử lý báo cáo | `admin` | `chưa code`; code: `admin.service.ts` `changeRoomStatus`, `changeReviewStatus`, `updateReportStatus` |
| `BR-ADMIN-003` | Admin không tự báo cáo phòng | `admin`, `rooms` | `chưa code`; code: `rooms.controller.ts` `reportRoom` ném `ForbiddenException` khi `role === 'ADMIN'` |
| `BR-ADMIN-004` | Trạng thái báo cáo chỉ nhận tập giá trị cố định; đổi trạng thái có ghi người đổi và thời điểm | `admin` | chưa code — `updateReportStatus` ghi chuỗi bất kỳ, không enum, không có cột người đổi/giờ đổi |
| `BR-ADMIN-005` | Mọi thao tác kiểm duyệt của admin để lại vết (ai, khi nào, từ trạng thái nào sang trạng thái nào) | `admin` | chưa code — chưa có bảng nhật ký kiểm duyệt |
| `BR-ADMIN-006` | Không khoá, không xoá tài khoản `ADMIN` qua API | `admin` | `chưa code`; code: `admin.service.ts` `toggleUserBan` chặn `ADMIN` |

## 9. Tiền

Đã chốt chuẩn tiền tại `LC-006` ([ADR-018](architecture/decisions.md)): lưu Prisma `Decimal` (`NUMERIC(18,2)` + `CHECK >= 0`), nhận/trả chuỗi thập phân ở biên API, không giữ tiền hay thanh toán trực tuyến (`LC-008`, `ADR-019`).

| Mã BR | Quy tắc | Module chủ | Thi hành |
|---|---|---|---|
| `BR-MONEY-001` | Bốn cột tiền (`price`, `electricityCost`, `waterCost`, `deposit`) lưu kiểu số thập phân có độ chính xác cố định `NUMERIC(18,2)`, đơn vị đồng, không dùng `float` | `rooms` | `LC-006`/`ADR-018` đã chốt; triển khai đưa `DECIMAL(65,30)` về `NUMERIC(18,2)` ở `API-004` |
| `BR-MONEY-002` | Tiền trả ra và nhận vào biên API là **chuỗi** số thập phân (ví dụ `"3500000.00"`), kiểm bằng `@IsDecimal`; web định dạng duy nhất bằng `formatMoney` (`src/lib/money-format.ts`) | `rooms`, mọi module trả tiền | `LC-006`/`ADR-018` đã chốt; đã code ở `ENG-004` (DTO + service) và `WEB-006` (`formatMoney`) |
| `BR-MONEY-003` | Giá thuê > 0; tiền điện, nước, cọc ≥ 0 | `rooms` | `LC-006`/`ADR-018` đã chốt; DTO đã kiểm (`ENG-004`, `@Matches(/[1-9]/)` cho giá); `CHECK >= 0` ở CSDL còn ở `API-004` |
| `BR-MONEY-004` | Đơn giá điện (đồng/kWh) và nước (đồng/m³ hoặc đồng/người) chỉ có nghĩa khi ở đơn vị tương ứng; nhãn đơn vị phải hiển thị ngay cạnh số | `rooms`, `lease` | `LC-006` đã chốt; đã code: `Room.waterChargeType` khai loại đơn vị nước (migration `20261128000007`), `meter_readings.unitPrice` chép lại đơn giá mỗi lần ghi, `usageCost()` trong `@phongtro/money` |
| `BR-LEASE-010` | Chỉ số công tơ mới phải ≥ chỉ số cũ; sai thì từ chối và báo người nhập, **không** tự sửa hay tự đảo | `rooms`, `lease` | đã code: `rooms.meter.ts` trả `400` kèm thông điệp tiếng Việt; CSDL có `CHECK (current >= previous)` nên không đường ghi nào lọt (`FR-LEASE-003`) |
| `BR-LEASE-007` | Mẫu hợp đồng do hệ thống sinh phải có câu nói rõ **không thay thế tư vấn pháp lý** | `lease_contracts` | đã code: `LEGAL_DISCLAIMER` trong `lease.pdf.ts`, in ở cuối mọi PDF; trang `/lease/[contractId]` cũng hiện câu này (`FR-LEASE-001`) |
| `BR-LEASE-008` | Số tiền trên hợp đồng lấy từ `Room`, **không** cho người dùng gõ lại | `lease_contracts`, `rooms` | đã code: `createLease` chép `price`/`deposit`/`electricityCost`/`waterCost` từ `Room`, DTO không nhận trường tiền nào (`FR-LEASE-001`) |
| `BR-LEASE-011` | Mỗi lần đổi trạng thái phiếu sửa chữa ghi **ai, khi nào, từ trạng thái nào sang đâu**; không xoá phiếu, không xoá lịch sử | `maintenance_tickets`, `ticket_events` | đã code: mọi chuyển trạng thái đi qua `changeTicketStatus` và ghi một dòng `ticket_events` (`FR-LEASE-004`) |
| `BR-LEASE-012` | Sự cố **khẩn** (mất điện, mất nước, hỏng khoá) chủ phòng phải phản hồi trong **24 giờ**; quá hạn thì ghi nhận vào điểm uy tín | `maintenance_tickets`, `landlord_trust_scores` | đã code: `dueAt = reportedAt + 24h` khi `isUrgent`, cờ `overdue` + `overdueHours`; **đã nối vào điểm uy tín** (`ENG-029`): thành phần `overdueTickets` (trọng số 10) trong `trust.config.ts`, `TrustService.gatherInput` gọi `countOverdueTickets()`. Quá **1/2** số phiếu bị quá hạn là hết điểm thành phần; chưa từng nhận phiếu nào thì thành phần bị **loại** khỏi phép chia, không bị 0 điểm (không phạt người mới). Test `AC-TRUST-020…022` |
| `BR-MONEY-011` | Chuẩn điện nước theo quận **chỉ công bố khi n ≥ 30**; không công bố theo từng phòng, không công bố giá của một chủ cụ thể | `utility_benchmarks` | đã code: `MIN_BENCHMARK_SAMPLES = 30` trong `utility-benchmark.ts`; dưới ngưỡng thì trả `published: false` + lý do, **không** trả số |
| `BR-DATA-009` | Dữ liệu điện nước dùng làm chuẩn phải **ẩn danh**: không có `roomId`, `userId`, hay mốc thời gian đủ chi tiết để truy ngược một hộ | `utility_benchmarks` | đã code: bảng chỉ có `district`/`kind`/`period` dạng `YYYY-MM` cấp tỉnh-quận; không khoá ngoại tới `rooms` hay `users` |
| `BR-REC-005` | Không so sánh tin đã ẩn hoặc đã xoá; phải **báo rõ phòng nào không còn** thay vì lặng lẽ bỏ khỏi bảng | `rooms` | đã code: `GET /rooms/compare?ids=` trả `missingIds` + `rooms` chỉ gồm tin còn hiển thị (`compare-rooms.ts`) |
| `BR-REC-001` | Không hiện hồ sơ ở ghép cho người chưa đăng nhập, và **không** hiện hồ sơ của người khác cho tới khi cả hai bấm "quan tâm" | `roommate_profiles` | đã code: toàn bộ `/roommates/*` sau `JwtGuard`; `getInterest` chỉ trả `matched: true` sau khi hai bên cùng quan tâm (`roommate.service.ts`) |
| `BR-DATA-010` | Giới tính, giờ giấc, thú nuôi, hút thuốc là **dữ liệu nhạy cảm**: chỉ dùng để ghép, **không** trả ra API công khai, không lộ trong gợi ý | `roommate_profiles` | đã code: `suggestions` chỉ trả `matchScore` + nhãn chung, **không** trả trường nhạy cảm của người khác (`toSuggestion`) |
| `BR-REC-002` | Không gợi ý người đã bị chặn hoặc tài khoản bị khoá | `roommate_profiles`, `users`, `user_blocks` | đã code: bảng `user_blocks` (UQ cặp chặn), `users.bannedAt`/`banReason` tách khỏi `isDeleted`, gợi ý lọc **cả hai chiều** chặn + `{ isDeleted: false, bannedAt: null }`. **Khoá tài khoản có hiệu lực ngay với token cũ** (`ENG-040`): `JwtStrategy.validate()` tra CSDL (cache 60 giây), `AdminService.toggleUserBan` gọi `invalidate()` nên không phải chờ cache. E2E `AC-AUTH-047/048` |
| `BR-REVIEW-012` | Câu trả lời dưới đánh giá **không được** chứa số điện thoại hay giá mới — việc đó dẫn sang chat, không đưa lên công khai | `review_answers` | đã code: `containsContactInfo()` chặn số điện thoại và giá trong câu trả lời (`review-qa.ts`) |
| `BR-REVIEW-013` | Câu hỏi và câu trả lời cũng phải **qua kiểm duyệt như đánh giá**, **và qua `fraud`**: nội dung bị chấm điểm gian lận trước khi vào hàng duyệt; đủ mức `reject` thì từ chối luôn, không đẩy cho admin | `review_questions`, `review_answers` | đã code: mọi câu hỏi/đáp tạo với `status = PENDING`, chỉ hiện khi `APPROVED` (`listQuestions`); `fraud/qa-fraud.ts` `scoreQaContent()` chấm tuổi tài khoản, nội dung ngắn, từ khoá kéo sang kênh riêng (`ib`/`zalo`/`telegram`), tự hỏi/đáp chính mình, dội nội dung 24 giờ — dùng cùng `REVIEW_WEIGHTS` và cùng ngưỡng với đánh giá (`BR-FRAUD-009`). `shouldRejectQa()` → `400` trước khi ghi. Test `AC-QA-010…019` |
| `BR-MONEY-005` | Hai giá trị tiền chỉ được cộng/trừ khi cùng đơn vị; không cộng "đồng/tháng" với "đồng/kWh" | `rooms`, `lease` | `LC-006` đã chốt; triển khai qua `packages/money` (`ENG-008`, `FR-MONEY-001`) |
| `BR-MONEY-006` | Làm tròn về đồng, nửa lên (HALF_UP) khi xuất ra chứng từ hay hợp đồng; so ngưỡng bằng số tiền, không bằng phần trăm đã làm tròn | mọi module có tiền | `LC-006`/`ADR-018` đã chốt; triển khai trong `packages/money` và `lease` |

## 10. Hợp đồng thuê và cọc (đề xuất)

Nhóm này **chưa có code và chưa có bảng**. Mọi dòng đòi bảng mới (hợp đồng, thanh toán, tất toán); đọc kèm đợt 3 của roadmap tính năng (`docs/proposals/features-roadmap.md`, chưa viết).

| Mã BR | Quy tắc | Module chủ | Thi hành |
|---|---|---|---|
| `BR-LEASE-001` | Cọc ≥ 0; thuê bao nhiêu tháng thì ghi rõ; không có cọc âm hay cọc lớn hơn tiền thuê các tháng cọc | `lease` (đề xuất) | chưa code |
| `BR-LEASE-002` | Cọc mặc định bằng 1 tháng tiền thuê; trên 2 tháng phải có ghi chú lý do và chủ dự án xác nhận | `lease` | chưa code |
| `BR-LEASE-003` | Tất toán trả phòng: số trả lại = cọc − tiền điện/nước còn nợ − hư hỏng đã có biên bản; số còn nợ không vượt quá cọc, vượt thì phải có biên bản hai bên xác nhận | `lease` | chưa code |
| `BR-LEASE-004` | Hợp đồng đã ký không sửa; đổi giá/kỳ hạn là phụ lục mới, giữ cả bản cũ | `lease` | chưa code |
| `BR-LEASE-005` | Biên bản nhận phòng và ảnh tình trạng phòng là chứng từ bắt buộc trước khi tính thiệt hại giữ cọc | `lease` | chưa code |
| `BR-LEASE-006` | Hệ thống không tự chuyển hay giữ tiền cọc; chỉ ghi nhận người dùng xác nhận đã chuyển, giống nguyên tắc N5 | `lease` | chưa code |

## 11. Dữ liệu và quyền riêng tư

| Mã BR | Quy tắc | Module chủ | Thi hành |
|---|---|---|---|
| `BR-DATA-001` | API công khai không trả `passwordHash`, `googleId`, địa chỉ IP người đánh giá | `auth`, `users`, `reviews` | `chưa code`; code: `users.service.ts` `select` không lấy hai cột đầu; `reviews.service.ts` không `select` `ipAddress` ở `findByRoom`, nhưng `admin.service.ts` trả cả bản ghi review cho admin (đúng vai trò) |
| `BR-DATA-002` | `Review.ipAddress` chỉ dùng chống gian lận, xóa/ẩn danh sau **90 ngày**; `Message` giữ **24 tháng**; tài khoản khóa/xóa giữ **12 tháng** rồi ẩn danh (giữ đánh giá dạng "người dùng đã xóa") (`LC-010` đã chốt) | `reviews`, `chat`, `users` | chưa code — cần job định kỳ dọn/ẩn danh |
| `BR-DATA-003` | API khoá `passwordHash` bằng `select` tường minh; không dựa vào việc bóc sau khi truy vấn | `users`, `admin` | chưa code — `auth.service.ts` bóc bằng destructuring; thêm cột mới vào `users` là có nguy cơ lộ |
| `BR-DATA-004` | Số điện thoại chủ phòng chỉ mở qua nút/luồng "Hiện số" cho người đã đăng nhập (có lưu vết và chống thu thập tự động), không trả trần trong payload công khai; số người thuê chỉ hiện trong hội thoại liên quan (`ADR-014` đã chốt) | `rooms`, `users`, `chat` | chưa code — hiện `findOne` và `getSavedRooms` còn trả trần `phone` của chủ (`PIT-413`) |
| `BR-DATA-005` | Thiếu biến môi trường bắt buộc thì ứng dụng dừng hẳn ở lúc khởi động, không chạy với giá trị mặc định nới lỏng | mọi module | `chưa code`; code: `jwt.strategy.ts` ném lỗi khi thiếu `JWT_SECRET`; `ai.service.ts` ném lỗi khi thiếu `GEMINI_API_KEY` — nhưng vì ném trong constructor nên danh sách key rỗng chặn **toàn bộ** backend, kể cả luồng không dùng AI |
| `BR-DATA-006` | Log không chứa mật khẩu, token, API key, số điện thoại, địa chỉ IP đầy đủ | mọi module | chưa code — `ai.service.ts` ghi 4 ký tự cuối của key (chấp nhận được); `chat.gateway.ts` còn `console.log` |
| `BR-DATA-007` | Tài khoản đã xoá mềm (`isDeleted`) bị loại khỏi mọi danh sách công khai và không hiện trong kết quả tìm kiếm | `users`, `rooms`, `admin` | chưa code — `findAll` của phòng **không** lọc chủ đã bị khoá; `admin.service.ts` `getUsers` trả cả người đã xoá |
| `BR-DATA-008` | Người dùng có quyền tải về và xóa/ẩn danh dữ liệu cá nhân (sau thời hạn lưu chứng từ khiếu nại), kèm chính sách quyền riêng tư công khai (`LC-010` đã chốt) | `users` | chưa code — hiện chỉ có xóa mềm tài khoản |
| `BR-DATA-011` | Dữ liệu gửi ra dịch vụ ngoài (ảnh gửi Google Gemini để AI đọc) phải **nói rõ cho người dùng biết trước khi gửi**, trong chính sách và ngay tại chỗ bấm | `rooms`, `analytics` | đã code: `DRAFT_DATA_NOTICE` (`rooms.draft.ts`) do backend trả trong mọi phản hồi soạn nháp, nói rõ ảnh sang Google và máy chỉ soạn nháp; web hiện nguyên văn cạnh nút chọn ảnh. Test `AC-ROOM-031/043` |
| `BR-UPLOAD-001` | Toạ độ GPS trong EXIF là vị trí nhà người dùng: **chỉ dùng nội bộ** để đối chiếu với địa chỉ tin, **không** trả ra API công khai, không lưu trên CDN | `upload`, `rooms`, `fraud` | đã code: `strip_metadata` khi upload; **đã sửa lỗ rò** — trước đây `include: { images: true }` trả cả `exifLat`/`exifLng` ra API công khai, nay mọi chỗ trả ảnh dùng `PUBLIC_ROOM_IMAGES` (`rooms/rooms.image-select.ts`, chỉ `id`/`url`/`isPrimary`/`hash`). `analyzePhotoSignals()` đọc GPS nhưng kết quả **không chứa** toạ độ (test `AC-FRAUD-026`) |

## 12. Niềm tin và xác minh đã thuê

Đã chốt theo `LC-007` ([product.md](progress/pending/product.md)): áp dụng mô hình 3 mức, không yêu cầu hợp đồng ở đợt 1.

| Mã BR | Quy tắc | Module chủ | Thi hành |
|---|---|---|---|
| `BR-TRUST-001` | Mô hình xác minh đã thuê 3 mức: (1) đã nhắn tin, (2) chủ phòng xác nhận đã cho thuê, (3) chủ phòng và người thuê cùng xác nhận; nhãn hiển thị ghi đúng mức (`LC-007` đã chốt) | `reviews` (`trust`) | chưa code — triển khai ở `FR-TRUST-002` |
| `BR-TRUST-002` | Chỉ mức 2 và mức 3 được gắn huy hiệu "đã thuê" (`rentalVerified`); mức 1 chỉ hiển thị "đã nhắn tin"; không bắt buộc hợp đồng ở đợt 1 (`LC-007`) | `reviews` (`trust`) | chưa code — triển khai ở `FR-TRUST-002` |
| `BR-TRUST-003` | Trạng thái xác minh đã thuê có thể thu hồi khi hai bên báo sai hoặc theo kết luận khiếu nại và phải lưu vết (`revokedAt`) (`LC-007`) | `reviews` (`trust`) | đã code: `revokedAt` + `revokedReason`; `POST /rooms/:roomId/reviews/:id/revoke-rental` cần năng lực `REVIEW_MODERATE`, **không xoá đánh giá**; `showsRentalBadge()` để chỗ hiển thị hỏi đúng. Đã bị thu hồi thì hai bên **không tự nâng lại** được (`raiseVerification`) |
| `BR-TRUST-007` | Khiếu nại có hạn xử lý **48 giờ** kể từ lúc mở; quá hạn thì hệ thống **báo động nội bộ cho admin**, **không** tự đóng và **không** tự xử lý | `disputes`, `notifications` | đã code: `dueAt = openedAt + 48h`, `GET /admin/disputes` trả cờ `overdue`/`overdueHours`; `disputes.overdue.ts` `alertOverdueDisputes()` chạy trong job đêm, gửi thông báo cho **mọi người có năng lực `REVIEW_MODERATE`**, chỉ báo **một lần** cho mỗi khiếu nại (báo lại mỗi đêm thì admin sẽ học cách bỏ qua). Không có đường tự đóng. Test `AC-TRUST-040…045` |
| `BR-TRUST-008` | Kết luận khiếu nại **bắt buộc** có lý do và ít nhất một bằng chứng hoặc căn cứ; thiếu thì từ chối đóng | `disputes` | đã code: `resolveDispute` trả `400` khi `resolution` dưới 20 ký tự hoặc thiếu `basis` (`FR-TRUST-001`) |
| `BR-TRUST-009` | **Không xoá** khiếu nại; chỉ đóng. Mọi thay đổi trạng thái ghi vào nhật ký `dispute_events` (ai, khi nào, từ trạng thái nào sang đâu). Khi đóng phải **báo cả hai bên** | `disputes`, `dispute_events`, `notifications` | đã code: không có endpoint xoá; mọi chuyển trạng thái ghi một dòng `dispute_events` (khớp `BR-ADMIN-005`). `disputes.notify.ts` `notifyDisputeResolved()` gửi `DISPUTE_RESOLVED` cho **người mở và bên bị khiếu nại**, câu chữ theo góc nhìn từng người; lỗi gửi bị nuốt (kết luận đã ghi CSDL là sự thật). Test `AC-TRUST-030…035` |
| `BR-TRUST-004` | Công thức và trọng số điểm uy tín chủ phòng phải **công khai** trong tài liệu, không giấu; đổi trọng số phải tăng `modelVersion` để điểm cũ còn đối chiếu được | `landlord_trust_scores` | đã code: `TRUST_WEIGHTS` trong `trust.config.ts` có chú thích từng thành phần; điểm lưu kèm `modelVersion` (`FR-TRUST-003`) |
| `BR-TRUST-005` | **Không hạ điểm** uy tín vì khiếu nại chưa có kết luận; chỉ tính khiếu nại **đã có kết luận là chủ phòng có lỗi** | `landlord_trust_scores`, `disputes` | đã code: chỉ đếm `disputes` có `status = RESOLVED` **và** `againstUserId` là chủ phòng; khiếu nại `OPEN`/`IN_REVIEW`/`DISMISSED` không trừ điểm |
| `BR-TRUST-006` | Điểm uy tín luôn hiển thị kèm **số mẫu** và **ngày tính**; dưới ngưỡng mẫu tối thiểu thì không hiện điểm, chỉ hiện "chưa đủ dữ liệu" | `landlord_trust_scores` | đã code: response luôn có `sampleSize` + `computedAt`; dưới `MIN_SAMPLE` trả `insufficientData: true` và không trả `score` |
