# Miền: phòng trọ (rooms)

> **Tóm tắt:** Module lõi: đăng tin, tìm kiếm, trạng thái phòng, báo tin xấu. Đánh giá, hội thoại, gợi ý và phân tích giá đều treo vào `Room` nhưng thuộc module khác.
> **Đọc khi:** Sửa `backend/src/rooms/`, thêm bộ lọc tìm kiếm, đổi trạng thái phòng, hoặc làm màn đăng tin / chi tiết phòng.
> **Không cần đọc nếu:** Chỉ sửa đánh giá, chat hay trang quản trị (đọc domain của module đó).

---

# 0. Thẻ module

```yaml
module: rooms
thu_muc: backend/src/rooms/
so_huu:
  - Room
  - RoomImage
  - RoomAmenity
khong_so_huu:
  - Amenity        # danh mục seed ở prisma/seed.ts, module đọc
  - Review         # reviews
  - Conversation   # chat
  - Report         # báo cáo do người dùng tạo, admin xử lý
api:
  - GET /rooms
  - GET /rooms/my-rooms
  - GET /rooms/amenities
  - GET /rooms/:id
  - POST /rooms
  - POST /rooms/draft-from-images
  - PUT /rooms/:id
  - DELETE /rooms/:id
  - POST /rooms/:id/report
su_kien_ws: không có
man_hinh:
  - SCR-ROOM-01: /
  - SCR-ROOM-02: /rooms
  - SCR-ROOM-03: /rooms/[id]
  - SCR-ROOM-04: /post
  - SCR-ROOM-05: /post/[id]
  - SCR-ROOM-06: /dashboard
phu_thuoc:
  - fraud
  - auth
```

---

# 1. Tổng quan

- **Bài toán:** chủ phòng cần đăng tin minh bạch (giá thuê, điện, nước, cọc, quy tắc) và người thuê cần tìm được phòng đúng giá, đúng khu vực, đúng tiện nghi mà không phải đọc hàng chục tin rác.
- **Mục tiêu đo được:** chưa có số. Ứng viên: danh sách tìm kiếm ≤ 1 giây với 10.000 phòng; tỷ lệ tin bị gắn cờ gian lận.
- **Phạm vi:** tạo/sửa/xóa tin, ảnh, tiện nghi, tìm kiếm có lọc, quản lý trạng thái, báo tin xấu, danh mục tiện nghi.
- **Ngoài phạm vi:** điểm gian lận (`fraud`), ước lượng giá (`analytics`), đánh giá (`reviews`), hội thoại với chủ (`chat`), duyệt tin cuối cùng (`admin`).

---

# 2. Phân rã tính năng

| Mã FR | Tính năng | Trạng thái | Code / nguồn |
|---|---|---|---|
| `FR-ROOM-001` | Đăng tin kèm ảnh, tiện nghi, tọa độ | hiện có | `rooms/rooms.write.ts` `createRoom` |
| `FR-ROOM-002` | Tự chạy phân tích gian lận sau khi tạo/sửa | hiện có | `rooms.write.ts:65-69`, `:139-143` |
| `FR-ROOM-003` | Tìm kiếm, lọc, sắp xếp, phân trang | hiện có | `rooms/rooms.search.ts` `searchRooms` |
| `FR-ROOM-004` | Chi tiết phòng, tăng lượt xem | hiện có | `rooms/rooms.service.ts` `findOne` |
| `FR-ROOM-005` | Tin của tôi | hiện có | `rooms/rooms.service.ts` `findByOwner` |
| `FR-ROOM-006` | Sửa tin, chặn chủ đổi trạng thái | hiện có | `rooms/rooms.write.ts` `updateRoom` |
| `FR-ROOM-007` | Xóa tin (chủ hoặc admin) | hiện có | `rooms/rooms.write.ts` `removeRoom` |
| `FR-ROOM-008` | Báo tin xấu | hiện có | `rooms/rooms.report.ts` `reportRoom` |
| `FR-ROOM-009` | Danh mục tiện nghi | hiện có | `rooms/rooms.service.ts` `findAllAmenities` |
| `FR-ROOM-010` | Chuẩn hóa tên quận/phường khi lọc | hiện có | `rooms/rooms.district-map.ts` `normalizeSearchQuery`, `getDistrictSearchTerms` |
| `FR-ROOM-012` | AI soạn **bản nháp** tin đăng từ ảnh (không tự đăng) | hiện có | `rooms/rooms.draft.service.ts` `draftFromImages`, lõi thuần ở `rooms/rooms.draft.ts` |
| `FR-MONEY-001` | Tổng chi phí thuê/tháng | đề xuất | [features-roadmap.md](../../proposals/features-roadmap.md) đợt 2 |
| `FR-PRICE-004` | Huy hiệu giá hợp lý trên trang phòng | đề xuất | [features-roadmap.md](../../proposals/features-roadmap.md) đợt 2 |
| `FR-SEARCH-001` | Tìm theo thời gian đi làm | đề xuất | [features-roadmap.md](../../proposals/features-roadmap.md) đợt 4 |

---

# 3. Ngôn ngữ thống nhất

| Thuật ngữ (người dùng) | Tên trong code/CSDL | Nghĩa | Nguồn |
|---|---|---|---|
| Tin đăng / phòng | `Room` | Một phòng cho thuê, gắn chủ sở hữu | `schema.prisma` |
| Chủ phòng | `Room.ownerId` → `User` | Người đăng tin | `schema.prisma` |
| Ảnh phòng | `RoomImage` | Nhiều ảnh một phòng, có `isPrimary`, `hash` | `schema.prisma` |
| Tiện nghi | `Amenity` / `RoomAmenity` | Danh mục chung ↔ nhiều-nhiều với phòng | `schema.prisma` |
| Giá thuê | `Room.price` (`Decimal`) | Tiền thuê cơ bản, chưa gồm điện nước | `schema.prisma` |
| Tiền cọc | `Room.deposit` (`Decimal`) | Số tiền đặt cọc | `schema.prisma` |
| Loại phòng | `Room.type` | Chuỗi tự do (`Phòng trọ`, `Ký túc xá`…), chưa có danh mục chuẩn | `schema.prisma` |
| Trạng thái | `RoomStatus` | `AVAILABLE`, `RENTED`, `HIDDEN`, `PENDING` | `schema.prisma` |
| Tin xấu | `Report` | Khiếu nại của người dùng về một phòng | `schema.prisma` |

---

# 4. Ranh giới và quyết định

- **Sở hữu (ghi):** `Room`, `RoomImage`, `RoomAmenity`.
- **Không bao giờ sở hữu:** `Amenity` (đọc), `Review`, `Conversation`, trạng thái báo cáo.
- **Gọi trực tiếp:** `fraud` (`FakeListingService.analyzeRoom`) sau khi tạo/sửa; `auth` qua guard.
- **Đường CSDL:** chỉ qua `PrismaService`; không `$queryRaw` ([ADR-007](../../architecture/decisions.md)).

| Quyết định | Mã | Lý do | Ảnh hưởng tới module |
|---|---|---|---|
| Chủ không tự đổi `status` khi sửa tin | `BR-ROOM-004` | Tránh lách duyệt | `update` bỏ `status` khỏi DTO |
| Phân tích gian lận không chặn việc đăng tin | `BR-FRAUD-008` | Lỗi phân tích không được làm hỏng nghiệp vụ chính | Lỗi bị nuốt, xem mục 13 |
| Lọc quận/phường bằng danh sách từ khóa đồng nghĩa | — | Địa chỉ nhập tự do, không có cột quận chuẩn | `getDistrictSearchTerms` ~500 dòng |
| Dùng Prisma thay SQL thuần | [ADR-007](../../architecture/decisions.md) | An toàn kiểu | Mọi truy vấn |

---

# 5. Mô hình miền

```mermaid
erDiagram
    User ||--o{ Room : "sở hữu"
    Room ||--o{ RoomImage : "có ảnh"
    Room ||--o{ RoomAmenity : "có tiện nghi"
    Amenity ||--o{ RoomAmenity : "được gắn"
    Room ||--o{ Review : "nhận đánh giá"
    Room ||--o{ Report : "bị báo cáo"
    Room {
        string id PK
        string ownerId FK
        decimal price
        decimal electricityCost
        decimal waterCost
        decimal deposit
        string status
        float avgRating
        int reviewCount
        int viewCount
    }
    RoomImage {
        string id PK
        string roomId FK
        bool isPrimary
        string hash
    }
    RoomAmenity {
        string roomId PK
        string amenityId PK
    }
```

| Thực thể | Bảng | Vai trò với module | Trạng thái | Chi tiết |
|---|---|---|---|---|
| `Room` | `rooms` | ghi, gốc tập hợp | 4 trạng thái | [data-model.md](../../architecture/data-model.md) mục 2 |
| `RoomImage` | `room_images` | ghi, con | xóa theo phòng | — |
| `RoomAmenity` | `room_amenities` | ghi, bảng nối | — | — |
| `Amenity` | `amenities` | đọc | `name` duy nhất | — |
| `Review` | `reviews` | đọc (`avgRating`, `reviewCount` do `reviews` ghi) | — | domain `reviews` |

---

# 6. Luồng nghiệp vụ

## 6.1 Đăng tin mới

```mermaid
sequenceDiagram
    autonumber
    actor L as Chủ phòng
    participant W as Next.js /post
    participant C as RoomsController
    participant S as RoomsService
    participant F as FakeListingService
    participant P as Prisma
    participant D as PostgreSQL
    L->>W: nhập tin, tải ảnh
    W->>C: POST /rooms (Bearer)
    C->>C: JwtGuard + LandlordGuard
    C->>S: create(ownerId, dto)
    S->>P: room.create kèm images, amenities (nested)
    P->>D: INSERT
    S->>F: analyzeRoom(room.id)
    F->>P: đọc phòng, chủ, ảnh trùng, giá khu vực
    F-->>S: điểm + trạng thái mong muốn
    S->>P: findUnique lấy lại phòng
    S-->>C: room
    C-->>W: 201 room
```

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| 1 | Controller | Kiểm JWT và `LandlordGuard` | 401 / 403 | `rooms.controller.ts` dòng 53–59 |
| 2 | Service | Ghi phòng, ảnh, tiện nghi trong một lệnh tạo | — | `rooms/rooms.write.ts` `createRoom` |
| 3 | Service | Chạy phân tích gian lận, lỗi thì `console.error` và vẫn trả | không chặn | `rooms.write.ts:65-69` |
| 4 | Service | Đọc lại phòng để lấy trạng thái sau phân tích | — | `rooms.write.ts:72-88` |

## 6.2 Tìm kiếm

`GET /rooms` nhận `SearchRoomDto`: `keyword`, `minPrice`, `maxPrice`, `minArea`, `maxArea`, `minRating`, `selectedDistrict`, `amenities` (chuỗi phân cách dấu phẩy), `roomType`, `page` (≥ 1), `limit` (1–100), `sortBy` ∈ `newest | price_asc | price_desc | rating` (`BR-ROOM-011`). Chỉ đọc, không khóa.

---

# 7. Quy tắc nghiệp vụ

Dẫn từ [business-rules.md](../../business-rules.md) mục 2; không chép nguyên văn.

| Mã BR | Ý chính | Code thi hành | Thi hành |
|---|---|---|---|
| `BR-ROOM-001` | Bốn cột tiền không âm, lưu `Decimal` | `rooms/dto/room.dto.ts` `@IsDecimal` + `MONEY_DECIMAL_PATTERN`, giá > 0 | code + test (`ENG-004`); CSDL chưa có `CHECK` (`API-004`) |
| `BR-ROOM-002` | Chỉ `LANDLORD`/`ADMIN` đăng, sửa, xóa tin | `rooms.controller.ts` guard | code, chưa test |
| `BR-ROOM-003` | Chủ chỉ sửa/xóa tin của mình; admin xóa mọi tin | `rooms.write.ts` `updateRoom`, `removeRoom` | code, chưa test |
| `BR-ROOM-004` | Chủ không tự đổi `status` | `rooms.write.ts` `updateRoom` bóc `status` | code, chưa test |
| `BR-ROOM-005` | Bảng chuyển trạng thái | `admin.service.ts` `changeRoomStatus` | chưa code |
| `BR-ROOM-006` | Tin `PENDING`/`HIDDEN`/`RENTED` ẩn khỏi tìm kiếm | `searchRooms` lọc `AVAILABLE` | code, chưa test |
| `BR-ROOM-007` | Mỗi lần mở chi tiết tăng `viewCount` đúng 1 | `findOne` | code; F5 cũng tăng |
| `BR-ROOM-008` | Xóa tin giữ chứng từ khiếu nại | — | chưa code |
| `BR-ROOM-009` | Một người báo một phòng một lần; không tự báo phòng mình; admin không báo | `reportRoom`; controller chặn admin | một phần |
| `BR-ROOM-010` | Sửa tin phải chấm lại gian lận | `update` gọi `analyzeRoom` | code, lỗi bị nuốt |
| `BR-ROOM-011` | `sortBy` chỉ nhận 4 giá trị | `findAll` | code |

---

# 8. Hợp đồng API

| Method và đường dẫn | Việc | Guard | DTO vào | Mã lỗi | Gọi từ web |
|---|---|---|---|---|---|
| `GET /rooms` | Tìm kiếm | không | `SearchRoomDto` | 400 | `lib/api/room.api.ts` |
| `GET /rooms/my-rooms` | Tin của tôi | `JwtGuard, LandlordGuard` | — | 401, 403 | `room.api.ts` |
| `GET /rooms/amenities` | Danh mục tiện nghi | không | — | — | `room.api.ts` |
| `GET /rooms/:id` | Chi tiết | không | — | 404 | `room.api.ts` |
| `POST /rooms` | Tạo tin | `JwtGuard, LandlordGuard` | `CreateRoomDto` | 400, 401, 403 | `room.api.ts` |
| `PUT /rooms/:id` | Sửa tin | `JwtGuard, LandlordGuard` | `UpdateRoomDto` | 400, 403, 404 | `room.api.ts` |
| `DELETE /rooms/:id` | Xóa tin | `JwtGuard, LandlordGuard` | — | 403, 404 | `room.api.ts` |
| `POST /rooms/:id/report` | Báo tin xấu | `JwtGuard` | `{ reason }` | 401, 403, 404 | `room.api.ts` |

Sự kiện Socket.io: không có.

---

# 9. Phân quyền

| Vai trò | Được làm | Chỗ kiểm | Tách nhiệm |
|---|---|---|---|
| `RENTER` | Xem danh sách/chi tiết, lưu phòng, báo tin xấu | `rooms.controller.ts` dòng 77–90 | không được đăng tin |
| `LANDLORD` | Tạo, sửa, xóa tin của mình | `LandlordGuard` | không tự đổi trạng thái |
| `ADMIN` | Xóa mọi tin, đổi trạng thái | `admin.controller.ts` | không báo tin xấu |

`Role` enum là nợ khi chuyển sang năng lực ([ADR-011](../../architecture/decisions.md), `LC-001`).

| Trường | Ai thấy | Ai không thấy | Mã BR |
|---|---|---|---|
| `owner.phone` | công khai ở chi tiết phòng | — | `BR-DATA-004` |
| `owner.email` | không hiện công khai | mọi người | `BR-DATA-001` |

---

# 10. AI

Module chỉ dùng AI cho **một** việc: soạn **bản nháp** tin đăng từ ảnh (`FR-ROOM-012`). Ngoài ra nó gọi `FakeListingService` (module `fraud`) — bộ luật điểm, không dùng mô hình ([ADR-012](../../architecture/decisions.md)).

| Thành phần | Dùng cho | Đầu vào / đầu ra | Giới hạn an toàn | Mã BR / ADR |
|---|---|---|---|---|
| `FakeListingService` | Chấm tin đăng | phòng + chủ + ảnh trùng → điểm, trạng thái | điểm ≤ 100, `RENTED` không bị mở lại | `BR-FRAUD-001…005` |
| `RoomDraftService` | Soạn bản nháp từ ảnh | ≤ 6 ảnh (JPEG/PNG/WebP) → `fields` gợi ý + `withheld` + `notice` | **không ghi CSDL**, không tự đăng, không đoán giá/địa chỉ, 10 lượt/phút/tài khoản | `BR-ROOM-013`, `BR-ROOM-014`, `BR-DATA-011` |

Ba ràng buộc của `RoomDraftService`:

- Gọi `AiService` của module `analytics` (không tự tạo client thứ hai — hai bản sao sẽ xoay vòng API key độc lập và không dùng chung cache ảnh).
- Thiếu khoá AI, mô hình lỗi, hay trả chuỗi không đọc được: trả bản nháp **rỗng** kèm `aiUsed: false`, không ném `500`. AI hỏng không được chặn đường đăng tin (`BR-FRAUD-008` cùng tinh thần).
- Ảnh nháp **không** tải lên Cloudinary: chúng chưa phải ảnh tin đăng. Chủ phòng xác nhận bản nháp rồi mới đi luồng `POST /upload/images` + `POST /rooms`.

---

# 11. Màn hình

| Mã SCR | Màn | Route | Vai trò dùng | Dữ liệu gọi từ |
|---|---|---|---|---|
| `SCR-ROOM-01` | Trang chủ | `/(main)/` | mọi người | `lib/api/room.api.ts` |
| `SCR-ROOM-02` | Tìm kiếm phòng (bản đồ, bộ lọc) | `/(main)/rooms` | mọi người | `lib/api/room.api.ts` |
| `SCR-ROOM-03` | Chi tiết phòng | `/(main)/rooms/[id]` | mọi người | `room.api.ts`, `review.api.ts` |
| `SCR-ROOM-04` | Đăng tin | `/(main)/post` | `LANDLORD` | `room.api.ts`, `upload.api.ts` |
| `SCR-ROOM-05` | Sửa tin | `/(main)/post/[id]` | `LANDLORD` | `room.api.ts` |
| `SCR-ROOM-06` | Tin của tôi | `/(main)/dashboard` | `LANDLORD` | `room.api.ts` |

---

# 12. Phi chức năng

| Loại | Ngưỡng / hiện trạng | Cách kiểm | Nguồn |
|---|---|---|---|
| Hiệu năng | chưa đặt; chưa có chỉ mục trên `status`, `price`, `type` | chưa có | `prisma/migrations` |
| Giới hạn dữ liệu | `limit` ≤ 100, `page` ≥ 1 | DTO | `room.dto.ts` |
| Bảo mật | tìm kiếm công khai; không trả email chủ | review | `BR-DATA-001` |

---

# 13. Nợ kỹ thuật và điểm lệch

| Mã | Nội dung | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| `ENG-001` | ~~`rooms.service.ts` 1.883 dòng~~ — đã tách xong thành `rooms.search.ts`, `rooms.write.ts`, `rooms.report.ts`, `rooms.district-map.ts` + hai bảng địa danh ([done/backend/rooms.md](../../progress/done/backend/rooms.md)) | — | — |
| `ENG-004` | ~~Bốn cột tiền nhận `number` rồi ép số thực~~ — đã đổi sang chuỗi thập phân ở DTO, service ghi nguyên chuỗi vào `Decimal`, API trả chuỗi ([done/backend/rooms.md](../../progress/done/backend/rooms.md)) | còn `API-004` (`NUMERIC(18,2)` + `CHECK`) | chờ `API-004` |
| `ENG-005` | Lỗi phân tích gian lận bị nuốt bằng `console.error` | tin rác có thể lọt không ai biết | ghi hàng đợi chạy lại |
| — | `rooms.controller.ts` tắt 2 luật `no-unsafe-*` | che lỗi kiểu | bật lại sau khi tách file |
| — | `Room.type` là chuỗi tự do | lọc không chính xác | danh mục loại phòng |
| — | `viewCount` tăng cả khi tải lại | số lượt xem sai | chống trùng theo phiên |

---

# 14. Kiểm thử

| Mã AC | Kịch bản | Mức | Đã có |
|---|---|---|---|
| `AC-ROOM-001` | Chủ phòng A sửa tin của chủ phòng B → 403 | đơn vị | chưa |
| `AC-ROOM-002` | Gửi `status` trong `PUT /rooms/:id` → trạng thái không đổi | đơn vị | chưa |
| `AC-ROOM-003` | `limit=101` → 400; `limit=100` → nhận | đơn vị | chưa |
| `AC-ROOM-004` | Tin `PENDING`/`HIDDEN`/`RENTED` không có trong `GET /rooms` | đơn vị | chưa |
| `AC-ROOM-005` | Hai tin đồng thời cùng ảnh trùng chủ khác → tin sau bị gắn cờ | tích hợp | chưa |
| `AC-ROOM-006` | `reportRoom` cùng người cùng phòng hai lần → lần hai bị chặn | đơn vị | chưa |
| `AC-ROOM-027` | Mọi trường AI đề xuất đều gắn `suggested` + `needsConfirmation` | đơn vị | có |
| `AC-ROOM-028` | Giá, cọc, địa chỉ do AI trả về bị vứt và nằm trong `withheld` kèm lý do | đơn vị | có |
| `AC-ROOM-029` | Mức giá / số điện thoại lọt vào mô tả bị xoá khỏi bản nháp | đơn vị | có |
| `AC-ROOM-030` | AI không trả về gì → bản nháp rỗng, `aiUsed = false` | đơn vị | có |
| `AC-ROOM-031` | Bản nháp luôn kèm câu thông báo gửi ảnh ra ngoài | đơn vị | có |
| `AC-ROOM-032` | `isAvailable()` phản ánh đúng có/không có khoá AI | đơn vị | có |
| `AC-ROOM-033` | `generateVision` trả chuỗi rỗng khi chưa cấu hình khoá | đơn vị | có |
| `AC-ROOM-034` | Đọc JSON của mô hình thành trường gợi ý kèm cờ xác nhận | đơn vị | có |
| `AC-ROOM-035` | Soạn nháp không ghi vào CSDL, không tạo tin | đơn vị | có |
| `AC-ROOM-036` | Chưa có khoá AI → bản nháp rỗng, không gọi mô hình | đơn vị | có |
| `AC-ROOM-037` | Mô hình ném lỗi → bản nháp rỗng, không 500 | đơn vị | có |
| `AC-ROOM-038` | Không ảnh hoặc quá 6 ảnh → 400 | đơn vị | có |
| `AC-ROOM-039` | Định dạng ảnh không nhận → 400, không gửi mô hình | đơn vị | có |
| `AC-ROOM-040` | Mô hình trả chuỗi không phải JSON → `aiUsed = false` | đơn vị | có |
| `AC-ROOM-041` | `POST /rooms/draft-from-images` trả 201 và không tạo tin nào | tích hợp | có |
| `AC-ROOM-042` | Phản hồi có `withheld` gồm giá, cọc, địa chỉ kèm lý do | tích hợp | có |
| `AC-ROOM-043` | `notice` luôn nói rõ ảnh gửi Google và máy chỉ soạn nháp | tích hợp | có |
| `AC-ROOM-044` | Mô hình lỗi: `aiUsed = false`, route không 500 | tích hợp | có |

---

# 15. Truy vết

| Tính năng (mục 2) | Mã BR | Mã AC | ADR / LC | Nợ |
|---|---|---|---|---|
| `FR-ROOM-001` | `BR-ROOM-001…003`, `BR-MONEY-002` | `AC-ROOM-001` | `ADR-007` | `ENG-001`, `ENG-004` |
| `FR-ROOM-002` | `BR-FRAUD-001…005` | `AC-ROOM-005` | `ADR-012` | `ENG-005` |
| `FR-ROOM-003`, `FR-ROOM-010` | `BR-ROOM-006`, `BR-ROOM-011` | `AC-ROOM-003`, `AC-ROOM-004` | — | `ENG-001` |
| `FR-ROOM-004` | `BR-ROOM-007` | — | — | — |
| `FR-ROOM-006` | `BR-ROOM-004`, `BR-ROOM-010` | `AC-ROOM-002` | — | — |
| `FR-ROOM-007` | `BR-ROOM-003`, `BR-ROOM-008` | — | — | — |
| `FR-ROOM-008` | `BR-ROOM-009` | `AC-ROOM-006` | — | — |
| `FR-ROOM-012` | `BR-ROOM-013`, `BR-ROOM-014`, `BR-DATA-011` | `AC-ROOM-027…044` | `ADR-012`, `LC-010` | — |
| `FR-ROOM-005`, `FR-ROOM-009` | `BR-ROOM-002` | — | — | — |
