# Miền: người dùng (users)

> **Tóm tắt:** Giữ bản ghi `User` và hồ sơ của chính người đăng nhập: xem/sửa hồ sơ, tự chuyển giữa `RENTER` và `LANDLORD`, đổi mật khẩu, xoá mềm tài khoản, lưu/bỏ lưu phòng. Không cấp token (domain `auth`), không duyệt khoá tài khoản (domain `admin`).
> **Đọc khi:** Sửa `backend/src/users/`, thêm trường hồ sơ, đổi luật đổi vai trò, hoặc làm tab hồ sơ ở `/profile`.
> **Không cần đọc nếu:** Chỉ sửa đăng nhập/quên mật khẩu (domain `auth`) hay trang quản trị (domain `admin`).

---

# 0. Thẻ module

```yaml
module: users
thu_muc: backend/src/users/
so_huu:
  - User
  - SavedRoom
khong_so_huu:
  - Room              # rooms — module chỉ đọc để hiển thị phòng đã lưu
  - PasswordResetCode # auth
  - Notification      # notifications — module gọi NotificationsService, không ghi bảng
api:
  - GET /users/me
  - PUT /users/me
  - DELETE /users/me
  - PUT /users/change-password
  - GET /users/saved-rooms
  - GET /users/saved-rooms/:roomId
  - POST /users/saved-rooms/:roomId
  - DELETE /users/saved-rooms/:roomId
su_kien_ws: không có
man_hinh:
  - SCR-USER-01: /profile
phu_thuoc:
  - notifications
```

---

# 1. Tổng quan

- **Bài toán:** người dùng phải tự quản được danh tính và vai trò của mình (người thuê hay chủ trọ) mà không cần quản trị viên can thiệp, giữ được danh sách phòng quan tâm, và rời hệ thống khi muốn.
- **Mục tiêu đo được:** chưa có số. Ứng viên: tỷ lệ người đổi sang `LANDLORD` rồi đăng tin trong 7 ngày; số tài khoản bị xoá mềm mỗi tháng.
- **Phạm vi:** hồ sơ (`fullName`, `phone`, `avatarUrl`, `role`), đổi mật khẩu có mật khẩu hiện tại, xoá mềm tài khoản, phòng đã lưu.
- **Ngoài phạm vi:** đăng ký, đăng nhập, token, quên mật khẩu (`auth`); khoá/mở khoá, đánh dấu xác minh người dùng (`admin`); nội dung tin đăng (`rooms`).

---

# 2. Phân rã tính năng

| Mã FR | Tính năng | Trạng thái | Code / nguồn |
|---|---|---|---|
| `FR-USER-001` | Xem hồ sơ của mình (không trả `passwordHash`) | hiện có | `users.service.ts` `findById` (dòng 23–36) |
| `FR-USER-002` | Sửa hồ sơ: họ tên, số điện thoại, ảnh đại diện | hiện có | `users.service.ts` `update` (dòng 100–121) |
| `FR-USER-003` | Tự chuyển giữa `RENTER` và `LANDLORD`, chặn lên `ADMIN` | hiện có | `update` dòng 104–107 |
| `FR-USER-004` | Đổi mật khẩu, bắt buộc đúng mật khẩu hiện tại và mật khẩu mới khác cũ | hiện có | `changePassword` (dòng 132–159) |
| `FR-USER-005` | Xoá mềm tài khoản, chặn `ADMIN` tự xoá | hiện có | `delete` (dòng 123–130); `users.controller.ts` dòng 47–49 |
| `FR-USER-006` | Lưu phòng (idempotent) và báo chủ phòng | hiện có | `saveRoom` (dòng 187–219) |
| `FR-USER-007` | Bỏ lưu phòng | hiện có | `unsaveRoom` (dòng 221–230) |
| `FR-USER-008` | Danh sách phòng đã lưu, mới nhất trước | hiện có | `getSavedRooms` (dòng 161–185) |
| `FR-USER-009` | Kiểm một phòng đã lưu chưa | hiện có | `isRoomSaved` (dòng 232–243) |
| `FR-USER-010` | Tạo tài khoản nội bộ cho `auth` (băm mật khẩu, mặc định `RENTER`) | hiện có | `create` (dòng 38–59) |
| `FR-USER-011` | Tạo tài khoản Google (không mật khẩu) | hiện có | `createGoogleUser` (dòng 67–90) |
| `FR-USER-012` | Đặt lại mật khẩu từ mã OTP (dịch vụ cho `auth`) | hiện có | `updatePasswordHash` (dòng 92–98) |
| `FR-USER-013` | Tra người dùng theo email / `googleId`, luôn loại người đã xoá | hiện có | `findByEmail`, `findByGoogleId` (dòng 19–21, 61–65) |

Xem tính năng đề xuất ở [features-roadmap.md](../../proposals/features-roadmap.md).

---

# 3. Ngôn ngữ thống nhất

| Thuật ngữ (người dùng) | Tên trong code/CSDL | Nghĩa | Nguồn |
|---|---|---|---|
| Người dùng / tài khoản | `User` | Bản ghi duy nhất, mọi vai trò chung một bảng | `schema.prisma` |
| Người thuê | `Role.RENTER` | Vai trò mặc định | `schema.prisma` dòng 11–15 |
| Chủ trọ | `Role.LANDLORD` | Vai trò tự chuyển được sang | `users.service.ts` dòng 102 |
| Quản trị viên | `Role.ADMIN` | **không** tự lên được | `update` dòng 105 |
| Bị khoá | `User.isDeleted = true` | Xoá mềm, không xoá dòng; vẫn chặn đăng nhập | `delete`; `auth.service.ts` `login` |
| Đã xác minh | `User.isVerified` | Cờ hiển thị; **chỉ admin gạt được**, không dùng trong luật nào | `admin.service.ts` `toggleUserVerification` |
| Phòng đã lưu | `SavedRoom` | Cặp `(userId, roomId)` khoá chính kép | `schema.prisma` dòng 188–198 |
| Ảnh đại diện | `User.avatarUrl` | URL Cloudinary do `upload` trả về | `personal.tsx` dòng 129–132 |

---

# 4. Ranh giới và quyết định

- **Sở hữu (ghi):** `User` (hồ sơ, `role`, `isDeleted`, `passwordHash`), `SavedRoom`.
- **Không bao giờ sở hữu:** `Room` (chỉ đọc để trả danh sách đã lưu), `PasswordResetCode` (`auth`), `Notification` (chỉ gọi `NotificationsService.create`).
- **Gọi trực tiếp:** `notifications` — `UserService` inject `NotificationsService` để báo chủ phòng khi có người lưu tin (`users.service.ts` dòng 10, 208–216; `users.module.ts` dòng 4–8).
- **Bị gọi trực tiếp bởi:** `auth` (`AuthModule` import `UserModule`). Vì vậy chữ ký các hàm `create`, `createGoogleUser`, `updatePasswordHash`, `findByEmail`, `findById` là hợp đồng nội bộ — đổi phải sửa `auth.service.ts`.
- **Đường CSDL:** chỉ qua `PrismaService`; không `$queryRaw` ([ADR-007](../../architecture/decisions.md)).

| Quyết định | Mã | Lý do | Ảnh hưởng tới module |
|---|---|---|---|
| Một bảng `users` cho ba vai trò, vai trò trong token | [ADR-008](../../architecture/decisions.md), [ADR-011](../../architecture/decisions.md) | Ba vai trò đủ dùng | Đổi vai trò phải xoay token thì quyền mới có hiệu lực |
| Tự chuyển `RENTER` ↔ `LANDLORD` | `BR-USER-001` | Người thuê phòng cũng có thể cho thuê | `update` chặn mọi giá trị khác |
| Khoá = cờ `isDeleted`, không xoá dòng | `BR-USER-007` | Giữ chứng từ đánh giá, chat, báo cáo | Mọi khoá ngoại tới `users` là `RESTRICT` nên xoá cứng sẽ hỏng ([data-model.md](../../architecture/data-model.md) mục 3) |
| Phòng đã lưu dùng khoá chính kép + `upsert` | — | Lưu hai lần không sinh trùng | `saveRoom` idempotent |
| Một CSDL, không multi-tenant | [ADR-014](../../architecture/decisions.md) | Một người bán | Thiếu điều kiện `userId` là lỗ hổng trực tiếp; mọi truy vấn ở đây đều lọc `userId` |

---

# 5. Mô hình miền

```mermaid
erDiagram
    User ||--o{ SavedRoom : "lưu"
    Room ||--o{ SavedRoom : "được lưu"
    User {
        string id PK
        string fullName
        string email UK
        string phone
        string avatarUrl
        string role
        bool isVerified
        bool isDeleted
        datetime createdAt
        datetime updatedAt
    }
    SavedRoom {
        string userId PK
        string roomId PK
        datetime savedAt
    }
    Room {
        string id PK
        string ownerId FK
        string title
    }
```

| Thực thể | Bảng | Vai trò với module | Trạng thái | Chi tiết |
|---|---|---|---|---|
| `User` | `users` | ghi, gốc tập hợp | xoá mềm `isDeleted` | [data-model.md](../../architecture/data-model.md) mục 2 |
| `SavedRoom` | `saved_rooms` | ghi, bảng nối | xoá cứng khi bỏ lưu; cascade khi phòng bị xoá | — |
| `Room` | `rooms` | chỉ đọc (danh sách đã lưu, tên phòng để báo chủ) | — | domain `rooms` |

---

# 6. Luồng nghiệp vụ

## 6.1 Xem và sửa hồ sơ, đổi vai trò

```mermaid
sequenceDiagram
    autonumber
    actor U as Người dùng
    participant W as Next.js /profile
    participant C as UserController
    participant S as UserService
    participant P as Prisma
    participant D as PostgreSQL
    U->>W: mở tab Thông tin cá nhân
    W->>C: GET /users/me (Bearer)
    C->>S: findById(req.user.id)
    S->>P: user.findFirst({ id, isDeleted: false }) + select
    P->>D: SELECT
    D-->>S: hồ sơ
    S-->>W: user (không passwordHash)
    U->>W: đổi họ tên / điện thoại / vai trò, bấm Lưu
    W->>C: PUT /users/me
    C->>S: update(req.user.id, dto)
    alt role không phải RENTER/LANDLORD
        S-->>W: 400 "Role không hợp lệ"
    else hợp lệ
        S->>P: user.update
        S-->>W: hồ sơ mới
        W->>W: nếu role đổi, gọi /auth/refresh rồi fetchUser
    end
```

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| 1 | Controller | `req.user.id` lấy từ token, không nhận `id` từ URL | 401 nếu token hỏng | `users.controller.ts` dòng 24–28 |
| 2 | Service | `findById` lọc `isDeleted: false` và `select` tường minh | trả `null` nếu đã xoá — chưa ném 404 | `users.service.ts` dòng 23–36 |
| 3 | Service | Chặn `role` ngoài hai giá trị | 400 | dòng 104–107 |
| 4 | Web | Đổi vai trò thì làm mới token để quyền có hiệu lực ngay | — | `frontend/src/components/profiles/personal.tsx` dòng 70–81 |
| 5 | Web | Ảnh đại diện: chặn file ≠ jpg/jpeg/png/webp và > 5 MB trước khi tải | thông báo trên trình duyệt | `personal.tsx` dòng 107–116 |

## 6.2 Đổi mật khẩu

`PUT /users/change-password` → `changePassword`: đọc `passwordHash`; không có bản ghi hoặc `passwordHash` rỗng (tài khoản Google) → 401; `bcrypt.compare(currentPassword)` sai → 401; `newPassword` trùng mật khẩu cũ → 400; đúng thì băm lại 10 vòng và ghi (`users.service.ts` dòng 132–159). Không có DTO class cho route này: controller nhận `@Body()` dạng inline `{ currentPassword, newPassword }` nên **không** có `@MinLength(6)` (so với `ResetPasswordDto` của `auth` có). Web tự kiểm độ dài bằng zod ở `security.tsx` dòng 14–29.

## 6.3 Xoá tài khoản

```mermaid
sequenceDiagram
    autonumber
    actor U as Người dùng
    participant W as Next.js /profile (tab Bảo mật)
    participant C as UserController
    participant S as UserService
    participant P as Prisma
    U->>W: bấm Xoá tài khoản, xác nhận hộp thoại
    W->>C: DELETE /users/me
    alt token là ADMIN
        C-->>W: 403 "Admin không thể tự xóa tài khoản"
    else
        C->>S: delete(req.user.id)
        S->>P: user.update { isDeleted: true }
        S-->>W: user có isDeleted = true
        W->>W: logout, xoá token, về /
    end
```

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| 1 | Controller | Chặn `ADMIN` tự xoá | 403 | `users.controller.ts` dòng 47–49 |
| 2 | Service | Chỉ đặt `isDeleted = true`, không xoá dòng, **không** thu hồi token | — | `users.service.ts` dòng 123–130 |
| 3 | — | Token hiện có vẫn dùng được tới khi hết hạn (≤ 15 phút) hoặc tới lần làm mới | nợ, mục 13 | `auth.service.ts` `refreshToken` |

## 6.4 Lưu phòng

`POST /users/saved-rooms/:roomId` → `saveRoom`: kiểm phòng tồn tại (404 thực chất trả 400 "Room not found"), `upsert` theo khoá kép (lưu lại không sinh trùng), rồi nếu người lưu **không phải** chủ phòng thì tạo thông báo `SAVED_ROOM` cho chủ (`users.service.ts` dòng 187–219). Danh sách `GET /users/saved-rooms` trả mảng `Room` (kèm ảnh, tiện nghi, chủ) thay vì bản ghi `SavedRoom`, sắp `savedAt` giảm dần.

---

# 7. Quy tắc nghiệp vụ

Dẫn từ [business-rules.md](../../business-rules.md) mục 7 và 11; không chép nguyên văn.

| Mã BR | Ý chính | Code thi hành | Thi hành |
|---|---|---|---|
| `BR-USER-001` | Người dùng tự đổi vai trò chỉ giữa `RENTER` và `LANDLORD`, không tự lên `ADMIN` | `users.service.ts` `update` dòng 104–107 | code, chưa test |
| `BR-USER-003` | Đổi mật khẩu bắt buộc đúng mật khẩu hiện tại, mật khẩu mới khác cũ, tối thiểu 6 ký tự | `changePassword` dòng 142–149 | code cho hai vế đầu; **độ dài 6 không kiểm ở backend** (không có DTO) |
| `BR-USER-004` | Băm bcrypt 10 vòng, không trả mật khẩu | `create` dòng 44, `changePassword` dòng 151 | code; `changePassword` **trả cả bản ghi `User`** có `passwordHash` — xem mục 13 |
| `BR-USER-007` | Khoá = `isDeleted = true`; người bị khoá không đăng nhập được; không khoá được `ADMIN` | `delete`; nhánh chặn `ADMIN` ở controller | một nửa: `USER` tự xoá được, `ADMIN` bị chặn; phần "không đăng nhập được" nằm ở `auth` |
| `BR-USER-008` | Tài khoản Google không có mật khẩu, đổi mật khẩu phải đi qua quên mật khẩu | `changePassword` dòng 140 ném 401 khi `passwordHash` rỗng | code |
| `BR-DATA-001` | API công khai không trả `passwordHash`, `googleId`, IP | `findById`, `update` dùng `select` tường minh | code cho hai route đọc hồ sơ; **`changePassword` và `delete` trả nguyên bản ghi** |
| `BR-DATA-003` | Khoá cột nhạy cảm bằng `select`, không bóc sau truy vấn | `findById` tốt; `delete`/`changePassword` trả kiểu `User` đầy đủ | **lệch** — xem mục 13 |
| `BR-DATA-004` | Số của người thuê không hiện cho ai ngoài chủ phòng đang chat | `getSavedRooms` trả `owner.phone` cho chính người lưu (hợp lệ); `findById` trả `phone` của chính mình | code; số người thuê chưa bị lộ qua route này |
| `BR-DATA-007` | Tài khoản đã xoá mềm bị loại khỏi danh sách công khai | `findByEmail`, `findByGoogleId`, `findById` lọc `isDeleted: false`; `getSavedRooms` **không** lọc chủ đã bị khoá | một phần |
| `BR-DATA-008` | Người dùng có quyền tải về và xoá dữ liệu cá nhân | chỉ có xoá mềm | chưa code |
| `BR-DATA-005` | Thiếu cấu hình là cấm | không có biến môi trường riêng cho module | không áp dụng |

---

# 8. Hợp đồng API

| Method và đường dẫn | Việc | Guard | DTO vào | Mã lỗi | Gọi từ web |
|---|---|---|---|---|---|
| `GET /users/me` | Hồ sơ của tôi | `JwtGuard` | — | 401 | `lib/api/user.api.ts` `getMe` |
| `PUT /users/me` | Sửa hồ sơ, đổi vai trò | `JwtGuard` | inline `{ fullName?, phone?, avatarUrl?, role? }` | 400 role lạ, 401 | `user.api.ts` `updateMe` |
| `DELETE /users/me` | Xoá mềm tài khoản | `JwtGuard` | — | 401, 403 (`ADMIN`) | `user.api.ts` `deleteMe` |
| `PUT /users/change-password` | Đổi mật khẩu | `JwtGuard` | inline `{ currentPassword, newPassword }` | 400 trùng, 401 | `user.api.ts` `changePassword` |
| `GET /users/saved-rooms` | Phòng đã lưu | `JwtGuard` | — | 401 | `user.api.ts` `getSavedRooms` |
| `GET /users/saved-rooms/:roomId` | Đã lưu chưa | `JwtGuard` | — | 401 | `user.api.ts` `getSavedRoomStatus` |
| `POST /users/saved-rooms/:roomId` | Lưu phòng | `JwtGuard` | — | 400 phòng không có, 401 | `user.api.ts` `saveRoom` |
| `DELETE /users/saved-rooms/:roomId` | Bỏ lưu | `JwtGuard` | — | 401 | `user.api.ts` `unsaveRoom` |

Không có DTO class nào trong `backend/src/users/` (không có thư mục `dto/`); cả bốn route có thân đều nhận `@Body()` khai kiểu inline, nên **không** có `ValidationPipe` áp lên (không kiểm `phone` dạng nào, không giới hạn độ dài `fullName`, không kiểm `avatarUrl` là URL).

Sự kiện Socket.io: không có.

---

# 9. Phân quyền

| Vai trò | Được làm | Chỗ kiểm | Tách nhiệm |
|---|---|---|---|
| `RENTER` | Mọi route của mình; chuyển sang `LANDLORD` bất cứ lúc nào | `users.controller.ts` `JwtGuard`; `update` | không lên `ADMIN` |
| `LANDLORD` | Như trên; chuyển về `RENTER` | như trên | — |
| `ADMIN` | Sửa hồ sơ, đổi mật khẩu, lưu phòng; **không** tự xoá tài khoản | `users.controller.ts` dòng 47–49; web ẩn nút xoá ở `security.tsx` dòng 197 | khoá/mở khoá người khác là việc của `admin` |

Giới hạn đã biết: không route nào của module kiểm `role` khi sửa hồ sơ, nên một `ADMIN` gọi `PUT /users/me` với `role: "RENTER"` **sẽ tự giáng được xuống** — trái với tinh thần "chỉ giữa `RENTER`/`LANDLORD`" của `BR-USER-001` (luật chỉ nói "không lên `ADMIN`"). Chưa có mã cho trường hợp này; ghi ở mục 13.

`Role` enum là nợ khi chuyển sang năng lực ([ADR-011](../../architecture/decisions.md), `LC-001` đã chốt).

| Trường | Ai thấy | Ai không thấy | Mã BR |
|---|---|---|---|
| `passwordHash` | không ai qua đường dẫn select; **bị trả nguyên bản ghi** ở `changePassword`/`delete` | mọi người | `BR-DATA-001`, `BR-DATA-003` |
| `googleId` | không ai (không nằm trong `select`) | mọi người | `BR-DATA-001` |
| `phone` của tôi | chính tôi | người khác | `BR-DATA-004` |
| `phone` của chủ phòng | người đã lưu phòng đó | người chưa lưu | `BR-DATA-004`, `ADR-014` |

---

# 10. AI

Không có.

---

# 11. Màn hình

| Mã SCR | Màn | Route | Vai trò dùng | Dữ liệu gọi từ |
|---|---|---|---|---|
| `SCR-USER-01` | Hồ sơ: bốn tab Thông tin cá nhân / Bảo mật / Thông báo / Phòng đã lưu | `/(main)/profile` | mọi người đã đăng nhập | `lib/api/user.api.ts`, `lib/api/notification.api.ts`, `lib/api/upload.api.ts` |

Tab được chọn bằng query `?tab=` (`profile/page.tsx` dòng 17). Component nằm ngoài route dir: `frontend/src/components/profiles/{personal,security,notification,saved-rooms}.tsx`. `profile/page.tsx` chỉ có 74 dòng, phần lớn việc nằm ở component. Người chưa đăng nhập bị đẩy về `/login` (`profile/page.tsx` dòng 28–32). Bố cục chi tiết ở [screen-map.md](../../frontend/screen-map.md).

---

# 12. Phi chức năng

| Loại | Ngưỡng / hiện trạng | Cách kiểm | Nguồn |
|---|---|---|---|
| Hiệu năng | chưa đặt; `getSavedRooms` nạp sâu hai lớp (`room.images`, `room.amenities.amenity`, `room.owner`) — nặng nếu người dùng lưu hàng trăm phòng | chưa đo | `users.service.ts` dòng 161–185 |
| Giới hạn dữ liệu | danh sách phòng đã lưu **không phân trang**, không `take` | đọc code | dòng 162–182 |
| Bảo mật — mật khẩu | bcrypt 10 vòng; đổi mật khẩu không giới hạn tần suất | chưa có | `changePassword` |
| Bảo mật — phản hồi | `changePassword`, `delete` trả nguyên bản ghi `User` | review | `BR-DATA-003` |
| Dữ liệu cá nhân | mọi route đều lọc theo `userId` từ token, không có `id` trên URL nên không có chỗ đọc hồ sơ người khác | review | `users.controller.ts` |
| Tải ảnh | giới hạn 5 MB và bốn định dạng **chỉ ở trình duyệt** | `personal.tsx` dòng 107–116 | kiểm thật ở `upload`, xem [domain `upload`](../upload/domain.md) |

---

# 13. Nợ kỹ thuật và điểm lệch

| Mã | Nội dung | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| — | `changePassword` và `delete` trả **nguyên bản ghi `User`** gồm `passwordHash`, `googleId` | lộ băm mật khẩu qua phản hồi HTTP, vi phạm `BR-DATA-001`/`BR-DATA-003` | `select` tường minh hoặc trả `{ message }` |
| — | Không có DTO/`ValidationPipe` cho `PUT /users/me` và `PUT /users/change-password` | `role` nhận chuỗi lạ (được chặn ở service), `fullName`/`phone`/`avatarUrl` nhận mọi kiểu; độ dài mật khẩu 6 không kiểm | tạo `UpdateProfileDto`, `ChangePasswordDto` với `@MinLength(6)` |
| — | `ADMIN` tự giáng xuống `RENTER`/`LANDLORD` được | mất tài khoản quản trị, phải sửa tay trong CSDL | chặn khi `req.user.role === 'ADMIN'` nếu payload có `role` |
| `BR-USER-007` | Cờ `isVerified` do admin gạt nhưng **không** route nào đọc nó; `personal.tsx` hiện không có nhãn "đã xác minh" | người dùng thấy khác nhau nhưng không có quyền gì khác | dùng cờ cho hạn mức tin `10/3` theo `LC-009` đã chốt (`BR-ROOM-012`, `FR-ROOM-011`) |
| `BR-DATA-008` | Không có tải về/xoá dữ liệu cá nhân; xoá tài khoản chỉ là cờ | chưa đáp ứng quyền của người dùng | triển khai theo thời hạn lưu trữ `LC-010` đã chốt (12 tháng ẩn danh tài khoản khóa/xóa) |
| `BR-DATA-007` | `getSavedRooms` trả phòng của chủ đã bị khoá | người dùng thấy tin từ tài khoản bị khoá | lọc `owner.isDeleted: false` hoặc ẩn nhãn |
| — | `saveRoom` ném 400 "Room not found" cho phòng không tồn tại | web hiện thông điệp tiếng Anh | đổi thành 404 cùng câu tiếng Việt |
| — | `delete` và `changePassword` không thu hồi token đang sống | người vừa xoá vẫn gọi được API ≤ 15 phút | chấp nhận với `ADR-008`, hoặc thêm danh sách thu hồi |
| — | `unsaveRoom` không kiểm phòng có tồn tại, luôn trả `{ saved: false }` | đúng hành vi idempotent; ghi để không "sửa" thành lỗi | — |
| `ENG-003` | Đã có unit test `users.service.spec.ts` (10 test); còn thiếu test tích hợp / E2E theo mục 14 | các ca `select`/DTO còn lại | phần còn lại của `ENG-003` ([todo/backend.md](../../progress/todo/backend.md)) |
| `ENG-009` | `Role` enum, `LC-001` đã chốt (`ADR-011`) | — | chuyển sang năng lực |
| — | FR đề xuất đặt ở [features-roadmap.md](../../proposals/features-roadmap.md), bố cục màn ở [screen-map.md](../../frontend/screen-map.md) | — | — |

---

# 14. Kiểm thử

Backend hiện có 23 bộ unit test (158 test, gồm `users.service.spec.ts` với 10 test cho `update`, `changePassword`, `saveRoom`, `isRoomSaved`) và 10 test E2E API ở `backend/test/app.e2e-spec.ts`; `frontend/` có Playwright (`WEB-003`). Các ca tích hợp/E2E cho `users` còn lại theo dõi ở `ENG-003` ([ADR-016](../../architecture/decisions.md)).

| Mã AC | Kịch bản | Mức | Đã có |
|---|---|---|---|
| `AC-USER-001` | `PUT /users/me` với `role: "ADMIN"` → 400, vai trò không đổi | đơn vị | chưa |
| `AC-USER-002` | `PUT /users/me` với `role: "LANDLORD"` rồi gọi lại `/users/me` → thấy `LANDLORD` | tích hợp | chưa |
| `AC-USER-003` | Phản hồi `GET /users/me`, `PUT /users/me`, `PUT /users/change-password`, `DELETE /users/me` không chứa `passwordHash` | đơn vị | chưa (hiện **sẽ trượt** ở hai route sau) |
| `AC-USER-004` | `changePassword` với mật khẩu hiện tại sai → 401; mật khẩu mới trùng cũ → 400 | đơn vị | chưa |
| `AC-USER-005` | Tài khoản Google (`passwordHash = null`) gọi `change-password` → 401 | đơn vị | chưa |
| `AC-USER-006` | `ADMIN` gọi `DELETE /users/me` → 403 | đơn vị | chưa |
| `AC-USER-007` | Xoá tài khoản → `isDeleted = true`; `GET /users/me` sau đó trả `null` rỗng, không 500 | tích hợp | chưa |
| `AC-USER-008` | `POST /users/saved-rooms/:id` hai lần → `saved_rooms` đúng một dòng, chủ phòng nhận đúng một thông báo | tích hợp | chưa |
| `AC-USER-009` | Tự lưu phòng của mình → không tạo thông báo `SAVED_ROOM` | đơn vị | chưa |
| `AC-USER-010` | `GET /users/saved-rooms` sắp theo `savedAt` giảm dần và chỉ trả phòng của người gọi | đơn vị | chưa |
| `AC-USER-011` | Lưu phòng không tồn tại → 400 (sau khi sửa: 404) | đơn vị | chưa |
| `AC-USER-012` | `PUT /users/change-password` với `newPassword` dài 3 ký tự → bị từ chối (hiện **sẽ lọt**) | đơn vị | chưa |

---

# 15. Truy vết

| Tính năng (mục 2) | Mã BR | Mã AC | ADR / LC | Nợ |
|---|---|---|---|---|
| `FR-USER-001`, `FR-USER-002` | `BR-DATA-001`, `BR-DATA-003`, `BR-DATA-004` | `AC-USER-002`, `AC-USER-003` | `ADR-014` | thiếu DTO |
| `FR-USER-003` | `BR-USER-001` | `AC-USER-001`, `AC-USER-002` | `ADR-008`, `ADR-011`, `LC-001` (đã chốt) | `ADMIN` tự giáng |
| `FR-USER-004` | `BR-USER-003`, `BR-USER-004`, `BR-USER-008` | `AC-USER-004`, `AC-USER-005`, `AC-USER-012` | — | thiếu DTO, lộ `passwordHash` |
| `FR-USER-005` | `BR-USER-007`, `BR-DATA-008` | `AC-USER-006`, `AC-USER-007` | — | `BR-DATA-008`, lộ `passwordHash` |
| `FR-USER-006`, `FR-USER-007`, `FR-USER-009` | `BR-DATA-007` | `AC-USER-008`, `AC-USER-009`, `AC-USER-011` | — | chủ bị khoá vẫn hiện |
| `FR-USER-008` | `BR-DATA-004`, `BR-DATA-007` | `AC-USER-010` | — | không phân trang |
| `FR-USER-010`, `FR-USER-011`, `FR-USER-012`, `FR-USER-013` | `BR-USER-004`, `BR-USER-007` | — | `ADR-008` | hợp đồng nội bộ với `auth` |
