# Miền: chống gian lận (fraud)

> **Tóm tắt:** Hai bộ luật điểm cộng dồn — tin đăng ảo (6 luật) và đánh giá ảo (8 luật) — không dùng học máy, tổng chặn ở 100, ba ngưỡng `approve`/`flag`/`reject` tại 60 và 80. Module tự đổi `Room.status` và gửi thông báo; nó không lưu kết quả chấm.
> **Đọc khi:** Sửa `backend/src/fraud/`, đổi trọng số/ngưỡng một luật, thêm luật mới, hoặc xem vì sao một tin/đánh giá bị ẩn.
> **Không cần đọc nếu:** Chỉ sửa giao diện màn đăng tin hay màn phòng (đọc domain `rooms` / `reviews`).
> **Mục chính:** mục 7 (bảng luật chỉ dẫn `BR-FRAUD-001…009`), mục 10 (không có AI), mục 13 (nợ `AdminGuard` thiếu, luật nội dung sai chiều).

---

# 0. Thẻ module

```yaml
module: fraud
thu_muc: backend/src/fraud/
so_huu: []                            # không có bảng riêng
khong_so_huu:
  - Room            # rooms — module chỉ ghi cột status
  - RoomImage       # rooms — chỉ đọc hash để tìm ảnh trùng
  - User            # users — chỉ đọc createdAt, ownerId
  - Review          # reviews — chỉ đọc để chấm điểm đánh giá
  - Notification    # notifications — gọi service để tạo
api:
  - GET /fraud/listing/:roomId
su_kien_ws: không có
man_hinh:
  - SCR-ADMIN-03: /admin/rooms      # màn admin tự gọi /admin/rooms/:id/fraud, không gọi /fraud
  - SCR-ADMIN-04: /admin/reviews    # màn admin tự gọi /admin/reviews/:id/fraud
phu_thuoc:
  - rooms
  - reviews
  - admin
```

---

# 1. Tổng quan

- **Bài toán:** tin đăng ảo và đánh giá ảo làm mất giá trị của cả nền tảng. Với nhóm người thuê sinh viên, một tin "siêu rẻ" không tồn tại hoặc một loạt đánh giá 5 sao của chủ tự tạo là thiệt hại trực tiếp (mất cọc, mất thời gian đi xem).
- **Mục tiêu đo được:** chưa có số. Ứng viên: tỷ lệ tin vào `PENDING`/`HIDDEN` trên tổng tin đăng mỗi tuần; tỷ lệ khiếu nại xác nhận tin là ảo; thời gian admin xử lý hàng chờ.
- **Phạm vi:** hai bộ luật điểm (tin đăng, đánh giá); tính kết quả `approve`/`flag`/`reject`; đổi trạng thái phòng theo kết quả; thông báo cho chủ phòng; chấm lại một tin theo yêu cầu.
- **Ngoài phạm vi:** lưu kết quả chấm (không có bảng); duyệt cuối (`admin`); tính `avgRating` (`reviews`); dựng câu hỏi/hiển thị tay (`frontend`); chặn số tin đăng ở mức cứng (thuộc `rooms`, xem `BR-ROOM-012` / `LC-009` đã chốt).

---

# 2. Phân rã tính năng

| Mã FR | Tính năng | Trạng thái | Code / nguồn |
|---|---|---|---|
| `FR-FRAUD-001` | Chấm tin đăng bằng 6 luật, cộng điểm, chặn 100 | hiện có | `fraud/fake-listing.service.ts` `analyzeRoom` |
| `FR-FRAUD-002` | Luật giá bất thường theo quận + loại + diện tích 70–130% | hiện có | `fake-listing.service.ts` `checkPriceAnomaly`, `extractDistrict` |
| `FR-FRAUD-003` | Luật ảnh trùng giữa phòng của chủ khác nhau | hiện có | `fake-listing.service.ts` Rule 6, dòng 137–202 |
| `FR-FRAUD-004` | Áp kết quả vào `Room.status`, giữ `RENTED` | hiện có | `fake-listing.service.ts` dòng 207–221 |
| `FR-FRAUD-005` | Thông báo chủ phòng khi đổi trạng thái do gian lận, không lặp loại | hiện có | `fake-listing.service.ts` dòng 223–268 |
| `FR-FRAUD-006` | Chấm đánh giá bằng 8 luật | hiện có | `fraud/fake-review.service.ts` `analyze` |
| `FR-FRAUD-007` | Chấm lại một tin theo yêu cầu, không ghi CSDL | hiện có | `fraud.controller.ts` `analyzeListing` |
| `FR-FRAUD-008` | Chấm hàng loạt phục vụ màn admin (danh sách phòng/đánh giá) | hiện có | `admin/admin.service.ts` `getRooms`, `getReviews` |
| `FR-FRAUD-009` | Bảng cấu hình trọng số đọc từ ngoài code | đề xuất | chưa có file lõi; xem `BR-FRAUD-009` |

---

# 3. Ngôn ngữ thống nhất

| Thuật ngữ (người dùng) | Tên trong code/CSDL | Nghĩa | Nguồn |
|---|---|---|---|
| Điểm nghi ngờ | `FakeListingResult.score` / `FakeReviewResult.score` | Tổng có trọng số, `Math.min(100, …)` | `fake-listing.service.ts:205`, `fake-review.service.ts:198` |
| Đáng ngờ | `isSuspicious` | `score >= 60`, cùng ngưỡng với `flag` | cả hai service |
| Hành động | `action` | `'approve' \| 'flag' \| 'reject'` | `fake-listing.service.ts:9` |
| Lý do | `reasons: string[]` | Chuỗi tiếng Việt hiển thị cho admin/chủ | cả hai service |
| Điểm từng luật | `details: Record<string, number>` | Khóa: `newAccount`, `priceAnomaly`, `missingInfo`, `spamTitle`, `bulkPosting`, `duplicateImages` (tin) và `accountAge`, `reviewTooSoon`, `reviewSpeed`, `allFiveStar`, `shortComment`, `spamKeyword`, `selfReview`, `ipSharing` (đánh giá) | hai file |
| Phòng bị trùng ảnh | `duplicateRooms` | `{id, title}[]`, chỉ tin đăng | `fake-listing.service.ts:12` |
| Kết quả sạch | `cleanResult()` | Điểm 0, `approve`, khi không tìm thấy phòng/người | hai file |

---

# 4. Ranh giới và quyết định

- **Sở hữu (ghi):** không có bảng. Ghi duy nhất cột `Room.status` (và không ghi gì khác).
- **Không bao giờ sở hữu:** `Room` (rooms — chỉ `status`), `Review` (reviews — chỉ đọc), `Notification` (notifications — qua service), `RoomImage` (chỉ đọc `hash`).
- **Gọi trực tiếp:** `notifications` (`NotificationsService.create`) khi đổi trạng thái; `PrismaService` để đọc phòng, chủ, ảnh, lịch sử đánh giá.
- **Bị gọi bởi:** `rooms` (`analyzeRoom` sau `create` và `update`), `reviews` (`analyze` trong `create`/`update`), `admin` (`analyzeRoom`/`analyze` với `persist = false` khi liệt kê).
- **Đường CSDL:** chỉ qua `PrismaService`; không `$queryRaw` ([ADR-007](../../architecture/decisions.md)). Hệ quả: đếm theo cửa sổ thời gian (24 giờ, 7 ngày) phải làm trong bộ nhớ, xem `ADR-007` phần Ảnh hưởng.

| Quyết định | Mã | Lý do | Ảnh hưởng tới module |
|---|---|---|---|
| Bộ luật điểm cộng, không học máy | [ADR-012](../../architecture/decisions.md) | Luật đọc/giải thích được cho chủ phòng, không cần dữ liệu gán nhãn | Toàn bộ hai service; tham số viết cứng |
| Ba ngưỡng 60/80 dùng chung hai bộ luật | `BR-FRAUD-001…004` | Một kết luận cho admin, một ngưỡng cho người dùng | `Math.min(100, score)` + nhánh ba `action` |
| `reject` tin = tự ẩn `HIDDEN` (ngoại lệ N5) | `BR-FRAUD-002` | Tin giả gây thiệt hại ngay; admin xem lại sau | `fake-listing.service.ts:209` |
| Nội dung rỗng phạt 15, ngắn (< 15 ký tự) phạt 10 | `BR-FRAUD-006` | Sửa ở `ENG-014` để đánh giá rỗng không lọt nhẹ hơn ngắn | `fake-review.service.ts:127–137` |
| Không lưu kết quả chấm | — | Chưa có bảng; admin phải chấm lại mỗi lần mở danh sách | `admin.service.ts:118–131`, chi phí xem mục 12 |

---

# 5. Mô hình miền

Module không có thực thể riêng. Nó đọc/ghi trên `Room`, `RoomImage`, `User`, `Review`.

```mermaid
erDiagram
    User ||--o{ Room : "sở hữu"
    Room ||--o{ RoomImage : "ảnh có hash"
    User ||--o{ Review : "viết"
    Room ||--o{ Review : "nhận"
    Room {
        string id PK
        string ownerId FK
        string title
        string type
        decimal price
        int area
        decimal_null_lat lat
        datetime createdAt
        string status
    }
    RoomImage {
        string id PK
        string roomId FK
        string hash
    }
    User {
        string id PK
        datetime createdAt
    }
    Review {
        string id PK
        string reviewerId FK
        string roomId FK
        int rating
        string comment
        string ipAddress
        datetime createdAt
    }
```

| Thực thể | Bảng | Vai trò với module (ghi / đọc) | Trạng thái | Chi tiết |
|---|---|---|---|---|
| `Room` | `rooms` | đọc đầy đủ; **ghi** cột `status` | `AVAILABLE` / `PENDING` / `HIDDEN` / `RENTED` | [data-model.md](../../architecture/data-model.md) mục 2, 3.1 |
| `RoomImage` | `room_images` | đọc `hash` | — | `hash` lấy từ Cloudinary `etag`, không phải băm nội dung (`data-model.md` mục 2) |
| `User` | `users` | đọc `createdAt` của chủ / người đánh giá | — | `data-model.md` |
| `Review` | `reviews` | đọc `rating`, `comment`, `ipAddress`, `createdAt`, `reviewerId` | — | `data-model.md` |
| `Notification` | `notifications` | ghi qua `NotificationsService` | `ROOM_HIDDEN_FRAUD`, `ROOM_PENDING_FRAUD`, `ROOM_APPROVED_FRAUD` | `data-model.md` mục 2 |

---

# 6. Luồng nghiệp vụ

## 6.1 Chấm tin đăng sau khi tạo/sửa

```mermaid
sequenceDiagram
    autonumber
    actor L as Chủ phòng
    participant W as Next.js /post
    participant R as RoomsService
    participant F as FakeListingService
    participant P as Prisma
    participant N as NotificationsService
    participant D as PostgreSQL
    L->>W: lưu tin
    W->>R: POST /rooms
    R->>P: room.create (images, amenities, hash)
    P->>D: INSERT
    R->>F: analyzeRoom(room.id, persist = true)
    F->>P: room.findUnique kèm owner, images, amenities, reviews
    F->>P: room.findMany (giá cùng quận + loại, take 20)
    F->>P: room.count (số tin 7 ngày của chủ)
    F->>P: roomImage.findMany (hash trùng, phòng cũ hơn)
    F->>F: cộng 6 luật, Math.min(100, score)
    alt score >= 80 hoặc 60..79 và status khác
        F->>P: room.update status
        F->>P: notification.findFirst (loại gần nhất)
        F->>N: create(ROOM_HIDDEN_FRAUD / ROOM_PENDING_FRAUD / ROOM_APPROVED_FRAUD)
    end
    F-->>R: score, action, reasons, details
    R->>P: room.findUnique (đọc lại)
    R-->>W: 201 room
```

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| 1 | `RoomsService` | Ghi phòng kèm `imageHashes` → `RoomImage.hash` | — | `rooms/rooms.write.ts` `createRoom` |
| 2 | `RoomsService` | Gọi `analyzeRoom`; lỗi bị nuốt bằng `console.error` | không chặn đăng tin | `rooms.write.ts:65-69` (create), `:139-143` (update) |
| 3 | `FakeListingService` | Không tìm thấy phòng → `cleanResult()` (điểm 0) | — | `fake-listing.service.ts:39` |
| 4 | `FakeListingService` | Ghi `status` mới | `persist = true` mới ghi | `fake-listing.service.ts:217` |
| 5 | `FakeListingService` | Giữ `RENTED` nếu kết quả là `AVAILABLE` | — | `fake-listing.service.ts:212–214` |

## 6.2 Chấm đánh giá trước khi lưu

`ReviewsService.create` gọi `fakeReviewService.analyze(reviewerId, roomId, rating, comment, createdAt, ipAddress)` rồi xử lý ba nhánh. **Module `fraud` không tự lưu và không tự ẩn đánh giá** — việc lưu, gỡ xác thực cùng IP, tính lại `avgRating` đều ở `reviews` (xem `docs/domains/reviews/domain.md` mục 6.1 và `BR-REVIEW-008`).

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| 1 | `FakeReviewService` | Đọc `reviewer`, `room`, lịch sử `reviewer`, đánh giá cùng IP 24 giờ trong một `Promise.all` | — | `fake-review.service.ts:33–56` |
| 2 | `FakeReviewService` | Thiếu người dùng hoặc phòng → `cleanResult()` | — | `:59` |
| 3 | `ReviewsService` | `reject` → 400, không lưu | — | `reviews.service.ts:156` |
| 4 | `ReviewsService` | `flag` → lưu `isVerified = false`, báo người viết | — | `reviews.service.ts:198, 218` |
| 5 | `ReviewsService` | `approve` → lưu `isVerified = true`, báo chủ phòng | — | `reviews.service.ts:218, 230` |

## 6.3 Chấm lại một tin theo yêu cầu (admin)

`GET /fraud/listing/:roomId` gọi `analyzeRoom(roomId, false)`: **tính điểm nhưng không ghi trạng thái, không gửi thông báo** (`fraud.controller.ts:21`). Màn admin `SCR-ADMIN-03` không gọi đường này mà gọi `GET /admin/rooms/:id/fraud` (`admin/admin.service.ts:158–160`), cùng hành vi `persist = false`.

---

# 7. Quy tắc nghiệp vụ

Trọng số đầy đủ của hai bộ luật ở [business-rules.md](../../business-rules.md) mục 5 — **không chép lại** ở đây. Dưới chỉ ghi mã, chỗ thi hành và trạng thái.

| Mã BR | Ý chính | Code thi hành | Thi hành |
|---|---|---|---|
| `BR-FRAUD-001` | Tổng chặn 100; ≥ 60 là đáng ngờ | `Math.min(100, score)`, `isSuspicious` — cả hai service | code, chưa test |
| `BR-FRAUD-002` | ≥ 80 → `reject`; tin `HIDDEN`, đánh giá không lưu | `fake-listing.service.ts:209`, `reviews.service.ts:156` | code, chưa test |
| `BR-FRAUD-003` | 60–79 → `flag`; tin `PENDING`, đánh giá `isVerified = false` | `fake-listing.service.ts:209`, `reviews.service.ts:198` | code, chưa test |
| `BR-FRAUD-004` | < 60 → `approve`; tin `AVAILABLE`, đánh giá `isVerified = true` | nhánh cuối cả hai file | code, chưa test |
| `BR-FRAUD-005` | Phòng `RENTED` không bị kéo về `AVAILABLE` | `fake-listing.service.ts:212–214` | code, chưa test |
| `BR-FRAUD-006` | Nội dung rỗng phạt 15 điểm, ngắn (< 15 ký tự) phạt 10 điểm | `fake-review.service.ts:127–137` (rỗng 15, ngắn 10) | `test`: `fake-review.service.spec.ts` |
| `BR-FRAUD-007` | Chỉ chủ phòng nhận thông báo; không lặp cùng loại | `fake-listing.service.ts:231–268` | code, chưa test |
| `BR-FRAUD-008` | Thiếu dữ liệu thì 0 điểm, không coi là gian lận | `cleanResult()`, `checkPriceAnomaly` trả 0 khi < 3 mẫu hoặc thiếu quận | code |
| `BR-FRAUD-009` | Trọng số/ngưỡng nằm trong bảng cấu hình | viết cứng trong hai service | **chưa code** (`FR-FRAUD-009`) |

Ghi chú đối chiếu code:

- Rule 3 (thiếu thông tin) — mã nhận xét ghi "(0–20 điểm)" nhưng hàm cộng tối đa **35** (10 mô tả + 15 ảnh + 5 tọa độ); trần thực tế do `Math.min(100)` chặn. Bảng `business-rules.md` mục 5 đã ghi đúng "cộng tối đa 35".
- Rule 6 (ảnh trùng) — mã nhận xét ghi "(0–20 điểm)" nhưng nhánh trùng ảnh của **chủ khác** cộng **60** điểm và một mình đủ đưa tin qua ngưỡng `flag`. Nhánh trùng ảnh của chính mình mới là 15/20.
- Rule 4 (toàn 5 sao) — chỉ cộng điểm khi lịch sử có **≥ 3** đánh giá và tất cả, kể cả đánh giá đang xét, đều 5 sao (`fake-review.service.ts:114–125`). Nhánh `else` chỉ có trong `if`, tức `details.allFiveStar` không xuất hiện trong kết quả khi lịch sử < 3.
- Rule 8 (chung IP) — `score += details.ipSharing` nằm **trong** `if (ipAddress && sameIpReviews.length > 0)`; khi không có đánh giá cùng IP, khóa `ipSharing` không có trong `details` (không phải 0).
- Luật giá bất thường lấy `take: 20` phòng mới nhất rồi mới tính trung bình (`fake-listing.service.ts:306`), không lấy toàn bộ quận.

---

# 8. Hợp đồng API

| Method và đường dẫn | Việc | Guard | DTO vào | Mã lỗi | Gọi từ web |
|---|---|---|---|---|---|
| `GET /fraud/listing/:roomId` | Chấm điểm tin, không ghi CSDL | `JwtGuard, AdminGuard` | `roomId` trên path | 401/403 nếu không phải `ADMIN`; phòng không có → trả điểm 0 chứ không 404 | không có chỗ gọi |

- Không có endpoint cho đánh giá (bộ luật đánh giá chỉ được gọi qua `reviews`).
- Màn admin dùng đường khác: `GET /admin/rooms/:id/fraud` và `GET /admin/reviews/:id/fraud`, bọc `JwtGuard, AdminGuard` ở cấp controller (`admin/admin.controller.ts:18`) — gọi từ `frontend/src/lib/api/admin.api.ts:39,49`.
- Mã lỗi: `roomId` không tồn tại vẫn trả `200` với `score = 0`, `action = 'approve'` (`fake-listing.service.ts:39`) — thông tin "phòng không tồn tại" bị che thành "phòng sạch".

Sự kiện Socket.io: không có.

---

# 9. Phân quyền

| Vai trò | Được làm | Chỗ kiểm | Tách nhiệm |
|---|---|---|---|
| `RENTER` | Không được gọi chấm tin; gián tiếp chịu kết quả khi đánh giá | `fraud.controller.ts:10` (`JwtGuard, AdminGuard`) | Bị chặn 403 bởi `AdminGuard` (`ENG-013` đã sửa) |
| `LANDLORD` | Gián tiếp (tin của mình bị chấm) | — | Không tự đổi trạng thái do gian lận (`BR-ROOM-004`) |
| `ADMIN` | Chấm lại tin/đánh giá qua `/admin/*` | `AdminGuard` | Duyệt cuối (`BR-ADMIN-002`) |

| Trường | Ai thấy | Ai không thấy | Mã BR |
|---|---|---|---|
| `reasons`, `details` (điểm từng luật) | hiện cho mọi người có token gọi `/fraud` | đáng lẽ chỉ admin | `BR-DATA-001` |
| `review.ipAddress` | không trả ra trong `FakeReviewResult` | mọi người | `BR-DATA-002` |
| Nội dung `reasons` nhúng tiêu đề phòng | chủ phòng, admin | — | — |

---

# 10. AI (nếu có)

Module **không** dùng mô hình học máy hay dịch vụ ngoài ([ADR-012](../../architecture/decisions.md)): toàn bộ là số học trên dữ liệu CSDL. Đây là điểm cố ý — không có dữ liệu người dùng nào rời khỏi máy chủ.

| Thành phần | Dùng cho | Đầu vào / đầu ra | Giới hạn an toàn | Mã BR / ADR |
|---|---|---|---|---|
| `FakeListingService` (6 luật) | Chấm tin đăng | phòng + chủ + ảnh (hash) + giá khu vực → `score`, `action` | điểm ≤ 100; `RENTED` không bị mở lại; thiếu dữ liệu → 0 điểm | `BR-FRAUD-001…005`, `BR-FRAUD-008`, `ADR-012` |
| `FakeReviewService` (8 luật) | Chấm đánh giá | người viết + phòng + sao + nội dung + IP → `score`, `action` | điểm ≤ 100; `reject` ≥ 80; IP không ra khỏi máy | `BR-FRAUD-001…004`, `ADR-012` |

Rủi ro "lỗi ở dịch vụ ngoài" không áp dụng. Rủi ro ở đây là lỗi nội bộ: `analyzeRoom` ném lỗi thì `rooms.service.ts` nuốt lỗi và tin vẫn `AVAILABLE` (`PIT-104`, xem mục 13).

---

# 11. Màn hình

| Mã SCR | Màn | Route | Vai trò dùng | Dữ liệu gọi từ |
|---|---|---|---|---|
| `SCR-ADMIN-03` | Quản lý tin đăng (kèm điểm gian lận) | `/(admin)/admin/rooms` | `ADMIN` | `lib/api/admin.api.ts` `getRooms`, `getRoomFraud` → `/admin/*` |
| `SCR-ADMIN-04` | Kiểm duyệt đánh giá (kèm điểm gian lận) | `/(admin)/admin/reviews` | `ADMIN` | `lib/api/admin.api.ts` `getReviewFraud` → `/admin/*` |
| `SCR-ADMIN-06` | Hàng chờ khiếu nại + SLA (đề xuất) | `/admin/complaints` | `ADMIN` | chưa có code; đề xuất, xem [screen-map.md](../../frontend/screen-map.md) mục 2 |

`SCR-ADMIN-03` lấy dữ liệu theo [screen-map.md](../../frontend/screen-map.md) mục 1. Module `fraud` không có màn riêng; `SCR-ADMIN-06` là màn đề xuất có nhắc `FR-FRAUD-001` trong `screen-map.md`, dòng tính năng tương ứng ở [features-roadmap.md](../../proposals/features-roadmap.md).

---

# 12. Phi chức năng

| Loại | Ngưỡng / hiện trạng | Cách kiểm | Nguồn |
|---|---|---|---|
| Hiệu năng | chấm một tin: 4 truy vấn CSDL độc lập (`findUnique`, `findMany` giá take 20, `count` 7 ngày, `findMany` hash) | chưa có số đo | `fake-listing.service.ts:28, 117, 147, 294` |
| Hiệu năng | chấm một đánh giá: 4 truy vấn trong một `Promise.all`, mỗi truy vấn **không** giới hạn số dòng (`findMany` lịch sử cả đời) | chưa có số đo | `fake-review.service.ts:33–56` |
| Tải hàng loạt | màn admin chấm **tuần tự theo lô song song không giới hạn**: `Promise.all` trên từng phòng/đánh giá của một trang | mỗi ô là 4 truy vấn; trang 50 đánh giá = 200 truy vấn mỗi lần mở | `admin/admin.service.ts:118–131`, `:178–195` |
| Giới hạn dữ liệu | giá so sánh: `take: 20`; cần ≥ 3 mẫu | hằng trong code | `fake-listing.service.ts:306, 310` |
| Giới hạn dữ liệu | cửa sổ 24 giờ / 7 ngày tính trong bộ nhớ | — | `fake-listing.service.ts:121`, `fake-review.service.ts:99` |
| Bảo mật | IP người đánh giá chỉ dùng trong bộ nhớ để chấm, không trả trong kết quả | đọc mã | `fake-review.service.ts:5–11` |
| Bảo mật | `GET /fraud/listing/:roomId` chỉ `JwtGuard` | đọc mã | `fraud.controller.ts:9` |
| Dữ liệu cá nhân | `reasons` chứa tiêu đề phòng và số tin đã đăng của chủ | đọc mã | `fake-listing.service.ts:128` |

---

# 13. Nợ kỹ thuật và điểm lệch

| Mã | Nội dung | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| `ENG-013` | `FraudController` từng thiếu `AdminGuard` | Đã sửa: thêm `AdminGuard` (`fraud.controller.ts:10`) và test `fraud.controller.spec.ts` | đã xong |
| `ENG-014` | `BR-FRAUD-006` từng phạt rỗng 10 / ngắn 15 | Đã sửa: đổi thành rỗng 15 / ngắn 10 (`fake-review.service.ts:128–137`) và cập nhật `business-rules.md` | đã xong |
| `ENG-015` | `rooms.service.ts` nuốt lỗi chấm gian lận bằng `console.error` (`PIT-104`, `PIT-106`) | Tin có dấu hiệu gian lận vẫn `AVAILABLE`; không biết đã chấm hay chưa | Đẩy sang hàng đợi; hoặc đặt `PENDING` khi chưa chấm; thêm cột `fraudAnalyzedAt` |
| `ENG-016` | Không lưu kết quả chấm: không có bảng, không có cột | Admin chấm lại mỗi lần mở danh sách (chi phí ở mục 12); không đối soát được "tuần này bao nhiêu tin bị gắn cờ" | Bảng `fraud_scores` (roomId/reviewId, score, details JSON, createdAt) hoặc cột trên `Room`/`Review` |
| `ENG-017` | Trọng số và ngưỡng viết cứng ở hai service, khác nhau giữa tin (30/25/15/10/8/60) và đánh giá (50/35/30/25/20/15/10) | Đổi luật phải sửa code và triển khai lại; không có bảng đọc được | `BR-FRAUD-009`, `FR-FRAUD-009`: một file cấu hình có kiểu |
| `ENG-018` | Nhận xét mã từng ghi sai trần Rule 3 (0–20) và Rule 6 (0–20) | Đã sửa: cập nhật `0–35` và `0–60` dẫn `business-rules.md` mục 5 (`fake-listing.service.ts:70,138`) | đã xong |
| `ENG-019` | `FakeListingService` từng dùng `room: any` và `as any`; `comment` không nullable | Đã sửa: dùng `RoomStatus`, `Pick<Room, ...>` và `comment: string \| null \| undefined` | đã xong |
| `DOC-005` | Tài liệu dẫn còn thiếu: `docs/frontend/README.md` | Người đọc không có chỉ dẫn giao diện tổng quan | Đã tạo [docs/frontend/README.md](../../frontend/README.md) |
| — | `GET /fraud/listing/:roomId` trả `200` với điểm 0 khi phòng không tồn tại | Admin không phân biệt "phòng sạch" và "phòng đã xoá" | Trả 404 khi không tìm thấy phòng ở đường admin |
| — | `extractDistrict` ở `fake-listing.service.ts` chỉ nhận 4 tên quận ngoài mẫu `Quận N` | Tin ở quận khác (Thủ Đức, Bình Tân…) bị **bỏ toàn bộ** luật giá | Dùng chung danh sách 24 quận của `price-estimator.service.ts` |
| — | `Guest`/`dân` không phân biệt: `checkPriceAnomaly` so với mọi `status` trừ `HIDDEN`, gồm cả `RENTED` và `PENDING` | Giá trung bình khu vực bị kéo bởi tin đang chờ duyệt | Chỉ lấy `AVAILABLE` |

Các mã `ENG-013/014/018/019` đã xong, ghi ở [done/backend/fraud.md](../../progress/done/backend/fraud.md); `ENG-015…017` cấp ở [docs/progress/todo/backend.md](../../progress/todo/backend.md) (nơi duy nhất cấp `ENG-`); `DOC-005` cấp ở [docs/progress/todo/docs.md](../../progress/todo/docs.md).

---

# 14. Kiểm thử

Module `fraud` đã có 4 file unit test / 18 test (`fake-listing.service.spec.ts`, `fake-review.service.spec.ts`, `fraud.controller.spec.ts`, `fraud.config.spec.ts`, thuộc 23 suite / 158 unit test hiện có của backend, cộng 10 test E2E API ở `backend/test/app.e2e-spec.ts`); riêng `AC-FRAUD-009` tích hợp vẫn chưa có ([ADR-016](../../architecture/decisions.md)).

| Mã AC | Kịch bản | Mức | Đã có |
|---|---|---|---|
| `AC-FRAUD-001` | Điểm 59 → `approve`; 60 → `flag`; 79 → `flag`; 80 → `reject` | đơn vị | `fake-review.service.spec.ts`, `fake-listing.service.spec.ts` |
| `AC-FRAUD-002` | Cộng dồn vượt 100 (ví dụ 60 ảnh trùng chủ khác + 25 tài khoản mới + 15 spam) → `score = 100`, `reject` | đơn vị | `fake-review.service.spec.ts`, `fake-listing.service.spec.ts` |
| `AC-FRAUD-003` | Phòng `RENTED`, điểm 0 → vẫn `RENTED`; điểm 85 → `HIDDEN` | đơn vị | `fake-listing.service.spec.ts` |
| `AC-FRAUD-004` | Giá thấp hơn trung bình quận > 50% → +25; đúng 50% → +0; chỉ 2 phòng mẫu → +0 | đơn vị | `fake-listing.service.spec.ts` |
| `AC-FRAUD-005` | Ảnh trùng hash với phòng của chủ khác → +60 và tin từ `approve` chuyển `flag` | đơn vị | `fake-listing.service.spec.ts` |
| `AC-FRAUD-006` | `analyzeRoom` gọi lại hai lần cùng trạng thái → chỉ một thông báo (không lặp loại) | đơn vị | `fake-listing.service.spec.ts` |
| `AC-FRAUD-007` | Đánh giá của chủ phòng cho phòng mình → +50 (cộng các luật khác) | đơn vị | `fake-review.service.spec.ts` |
| `AC-FRAUD-008` | Nội dung rỗng → +15; nội dung ngắn (< 15 ký tự) → +10 (`BR-FRAUD-006`) | đơn vị | `fake-review.service.spec.ts` |
| `AC-FRAUD-009` | `analyzeRoom` ném lỗi giữa chừng → lỗi bị nuốt, tin vẫn `AVAILABLE` (tái hiện nợ ở mục 13) | tích hợp | chưa |
| `AC-FRAUD-010` | `RENTER` gọi `GET /fraud/listing/:roomId` → kỳ vọng 403 (`AdminGuard`) | đơn vị | `fraud.controller.spec.ts` |

---

# 15. Truy vết

| Tính năng (mục 2) | Mã BR | Mã AC | ADR / LC | Nợ |
|---|---|---|---|---|
| `FR-FRAUD-001` | `BR-FRAUD-001`, `BR-FRAUD-008` | `AC-FRAUD-001`, `AC-FRAUD-002` | `ADR-012` | trọng số viết cứng, nhận xét sai trần, kiểu `any` |
| `FR-FRAUD-002` | `BR-FRAUD-008` | `AC-FRAUD-004` | `ADR-012` | nhận xét sai trần |
| `FR-FRAUD-003` | `BR-FRAUD-008` | `AC-FRAUD-005` | `ADR-012` | nhận xét sai trần |
| `FR-FRAUD-004` | `BR-FRAUD-002…005` | `AC-FRAUD-003`, `AC-FRAUD-009` | `ADR-012` | nuốt lỗi chấm, không lưu điểm |
| `FR-FRAUD-005` | `BR-FRAUD-003`, `BR-FRAUD-007` | `AC-FRAUD-006` | — | — |
| `FR-FRAUD-006` | `BR-FRAUD-001…004`, `BR-FRAUD-006` | `AC-FRAUD-007`, `AC-FRAUD-008` | `ADR-012` | sai chiều `BR-FRAUD-006`, trọng số viết cứng |
| `FR-FRAUD-007` | `BR-FRAUD-001` | `AC-FRAUD-010` | — | thiếu `AdminGuard` |
| `FR-FRAUD-008` | `BR-ADMIN-002` | — | — | không lưu điểm |
| `FR-FRAUD-009` | `BR-FRAUD-009` | — | — | trọng số viết cứng |

Đếm: 9 tính năng, 9 mã BR (dải `BR-FRAUD-001…009`), 10 mã AC, 8 dòng nợ có mã (`ENG-013…019`, `DOC-005`); mã `ENG-` cấp ở [todo/backend.md](../../progress/todo/backend.md).
