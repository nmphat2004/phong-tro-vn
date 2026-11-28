# Miền: xác thực (auth)

> **Tóm tắt:** Cửa vào duy nhất của hệ thống: đăng ký email/mật khẩu, đăng nhập, làm mới token, đăng nhập Google, quên mật khẩu bằng mã 6 số gửi email. Phát JWT access 15 phút + refresh 7 ngày; mọi guard đọc vai trò từ token, không đọc lại CSDL. Ghi duy nhất bảng `password_reset_codes`.
> **Đọc khi:** Sửa `backend/src/auth/`, đổi cách ký/xoay token, đổi luồng quên mật khẩu hoặc Google, hoặc làm màn `/login`, `/register`, `/forgot-password`.
> **Không cần đọc nếu:** Chỉ sửa hồ sơ người dùng (domain `users`), phân quyền nghiệp vụ của admin (domain `admin`) hay giao diện đã đăng nhập.

---

# 0. Thẻ module

```yaml
module: auth
thu_muc: backend/src/auth/
so_huu:
  - PasswordResetCode
khong_so_huu:
  - User              # users — module chỉ ghi qua UserService.create / createGoogleUser / updatePasswordHash
  - Notification      # notifications — module không chạm
api:
  - POST /auth/register
  - POST /auth/login
  - POST /auth/refresh
  - POST /auth/google
  - POST /auth/forgot-password
  - POST /auth/verify-reset-code
  - POST /auth/reset-password
su_kien_ws: không có
man_hinh:
  - SCR-AUTH-01: /login
  - SCR-AUTH-02: /register
  - SCR-AUTH-03: /forgot-password
phu_thuoc:
  - users
```

---

# 1. Tổng quan

- **Bài toán:** người thuê và chủ phòng phải tạo được tài khoản và vào lại được mà không cần hỗ trợ thủ công; quên mật khẩu không được lộ danh sách email khách hàng.
- **Mục tiêu đo được:** chưa có số. Ứng viên: tỷ lệ đăng nhập Google thành công trên tổng lần bấm; số lần gọi `/auth/refresh` mỗi phiên (hiện chưa đo ở đâu).
- **Phạm vi:** đăng ký, đăng nhập mật khẩu, đăng nhập Google, cấp lại token, quên/đặt lại mật khẩu, guard `JwtGuard`/`AdminGuard`/`LandlordGuard`, `JwtStrategy`, gửi email qua `MailService`.
- **Ngoài phạm vi:** hồ sơ, đổi mật khẩu khi đã đăng nhập, khoá tài khoản, phòng đã lưu (domain `users`); duyệt khoá tài khoản (`admin`); đăng xuất thật (không có endpoint — xem mục 13).

---

# 2. Phân rã tính năng

| Mã FR | Tính năng | Trạng thái | Code / nguồn |
|---|---|---|---|
| `FR-AUTH-001` | Đăng ký email + mật khẩu, trả token ngay | hiện có | `auth.service.ts` `register` (dòng 55–62) |
| `FR-AUTH-002` | Đăng nhập mật khẩu, phân biệt không tồn tại / bị khoá / tài khoản Google-only | hiện có | `auth.service.ts` `login` (dòng 64–96) |
| `FR-AUTH-003` | Cấp JWT access 15 phút + refresh 7 ngày | hiện có | `auth.service.ts` `generateTokens` (dòng 41–53) |
| `FR-AUTH-004` | Làm mới token bằng refresh token | hiện có | `auth.service.ts` `refreshToken` (dòng 98–111) |
| `FR-AUTH-005` | Đăng nhập Google bằng id token hoặc access token | hiện có | `auth.service.ts` `googleLogin` (dòng 114–195) |
| `FR-AUTH-006` | Xin mã đặt lại mật khẩu, không tiết lộ email tồn tại | hiện có | `auth.service.ts` `forgotPassword` (dòng 198–228) |
| `FR-AUTH-007` | Gửi mã đặt lại qua email | hiện có | `mail.service.ts` `sendResetCode` |
| `FR-AUTH-008` | Kiểm mã đặt lại trước khi cho đổi mật khẩu | hiện có | `auth.service.ts` `verifyResetCode` (dòng 230–246) |
| `FR-AUTH-009` | Đặt lại mật khẩu bằng mã, mã dùng một lần | hiện có | `auth.service.ts` `resetPassword` (dòng 248–274) |
| `FR-AUTH-010` | Guard JWT dùng chung cho mọi route cần đăng nhập | hiện có | `guards/jwt.guard.ts`, `strategies/jwt.strategy.ts` |
| `FR-AUTH-011` | Guard vai trò `ADMIN` và `LANDLORD` | hiện có | `guards/admin.guard.ts`, `guards/landlord.guard.ts` |
| `FR-AUTH-012` | Gửi lại mã đặt lại (vô hiệu mã cũ) | hiện có | `auth.service.ts` `forgotPassword` dòng 210–213 |

Xem tính năng đề xuất ở [features-roadmap.md](../../proposals/features-roadmap.md).

---

# 3. Ngôn ngữ thống nhất

| Thuật ngữ (người dùng) | Tên trong code/CSDL | Nghĩa | Nguồn |
|---|---|---|---|
| Tài khoản | `User` | Bản ghi người dùng, do domain `users` ghi | `schema.prisma` |
| Mật khẩu | `User.passwordHash` | Băm bcrypt 10 vòng; rỗng với tài khoản Google | `users.service.ts` `create` |
| Access token | `accessToken` | JWT 15 phút, payload `{ sub, email, role }` | `auth.service.ts` dòng 42–47 |
| Refresh token | `refreshToken` | JWT 7 ngày, cùng payload, ký bằng bí mật riêng | `auth.service.ts` dòng 48–51 |
| Mã đặt lại mật khẩu / OTP | `PasswordResetCode.code` | Chuỗi 6 chữ số | `schema.prisma` |
| Email chỉ có Google | "Google-only account" | `User.passwordHash` rỗng | `auth.service.ts` dòng 82–86 |
| Tài khoản bị khoá | `User.isDeleted` | Xoá mềm; vẫn chặn cả đường Google | `admin.service.ts` `toggleUserBan` |
| Đăng xuất | — (không có trong code) | Web chỉ xoá token ở `localStorage` | `frontend/src/stores/auth.store.ts` |

---

# 4. Ranh giới và quyết định

- **Sở hữu (ghi):** `PasswordResetCode` (tạo, đánh dấu `used`, vô hiệu mã cũ).
- **Không bao giờ sở hữu:** `User`. Mọi lệnh ghi `users` đi qua `UserService` (`create`, `createGoogleUser`, `updatePasswordHash`) hoặc lệnh `prisma.user.update` để gắn `googleId` (`auth.service.ts` dòng 167–170).
- **Gọi trực tiếp:** `users` — `UserModule` được import để dùng `UserService` (`auth.module.ts` dòng 11). Module `auth` không gọi `notifications`; nó chỉ đi qua `UserService`, mà `UserModule` đã import `NotificationsModule` (`users.module.ts` dòng 4–8).
- **Đường CSDL:** chỉ qua `PrismaService`; không `$queryRaw` ([ADR-007](../../architecture/decisions.md)).

| Quyết định | Mã | Lý do | Ảnh hưởng tới module |
|---|---|---|---|
| JWT access 15 phút + refresh 7 ngày, payload `{ sub, email, role }` | [ADR-008](../../architecture/decisions.md) | Đã chạy, đủ đơn giản | Vai trò trong token cũ tối đa 15 phút; đổi vai trò phải xoay token (web làm ở `personal.tsx` dòng 74–80) |
| Web lưu token ở `localStorage` + `Bearer` cho đợt hiện tại; chuyển cookie `HttpOnly` là việc riêng trước mở công khai | [ADR-009](../../architecture/decisions.md) | Đã chốt giữ Bearer cho đợt hiện tại; chuyển cookie `HttpOnly` là hạng mục bảo mật riêng trước mở công khai | `frontend/src/lib/axios.ts` interceptor 401 gọi `/auth/refresh` một lần cho cả hàng đợi |
| Thiếu `JWT_SECRET` thì ứng dụng dừng | `BR-DATA-005` | Nguyên tắc N6, cấm chạy nới lỏng | `strategies/jwt.strategy.ts` dòng 11–14 ném lỗi trong hàm dựng |
| Phân quyền theo `Role` enum (`LC-001` đã chốt chuyển sang năng lực) | [ADR-011](../../architecture/decisions.md), `LC-001` | Code hiện dùng ba vai trò; `LC-001` đã chốt chuyển sang `User.capabilities` (`ENG-009`) | Guard so tên vai trò, cấm thêm nhánh mới (`ENG-009`) |
| Phản hồi quên mật khẩu luôn cùng một câu | `BR-USER-005` | Chống dò email | `forgotPassword` trả cùng thông điệp ở cả hai nhánh |

---

# 5. Mô hình miền

```mermaid
erDiagram
    User ||--o{ PasswordResetCode : "không có FK, nối bằng email"
    User {
        string id PK
        string email UK
        string passwordHash
        string googleId UK
        string role
        bool isDeleted
    }
    PasswordResetCode {
        string id PK
        string email
        string code
        datetime expiresAt
        bool used
        datetime createdAt
    }
```

| Thực thể | Bảng | Vai trò với module | Trạng thái | Chi tiết |
|---|---|---|---|---|
| `PasswordResetCode` | `password_reset_codes` | ghi, gốc tập hợp của module | `used` đúng/sai; hết hạn sau 10 phút | [data-model.md](../../architecture/data-model.md) mục 2 |
| `User` | `users` | đọc để đăng nhập; ghi gián tiếp qua `UserService` | xoá mềm bằng `isDeleted` | domain `users` |

`PasswordResetCode` **không có khoá ngoại** tới `users`, chỉ nối bằng `email`; email đổi hay tài khoản bị khoá sau khi xin mã thì mã vẫn còn hiệu lực trong 10 phút.

---

# 6. Luồng nghiệp vụ

## 6.1 Đăng nhập mật khẩu

```mermaid
sequenceDiagram
    autonumber
    actor U as Người dùng
    participant W as Next.js /login
    participant C as AuthController
    participant S as AuthService
    participant US as UserService
    participant P as Prisma
    participant D as PostgreSQL
    U->>W: email + mật khẩu
    W->>C: POST /auth/login
    C->>S: login(dto)
    S->>P: user.findFirst({ email })
    P->>D: SELECT
    D-->>P: user hoặc null
    alt không có
        S-->>W: 401 "Email không tồn tại"
    else isDeleted
        S-->>W: 401 "Tài khoản đã bị khóa"
    else không có passwordHash
        S-->>W: 401 gợi ý dùng Google
    else bcrypt sai
        S-->>W: 401 sai tài khoản hoặc mật khẩu
    else đúng
        S->>S: bóc passwordHash, generateTokens
        S-->>W: 200 { user, accessToken, refreshToken }
    end
    W->>W: setAuth, điều hướng /admin/dashboard nếu ADMIN, ngược lại /
```

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| 1 | Service | Tìm người dùng **kể cả** đã xoá để phân biệt "không có" với "bị khoá" | 401 khi null | `auth.service.ts` dòng 66–72 |
| 2 | Service | Chặn tài khoản `isDeleted` | 401 | dòng 75–79 |
| 3 | Service | Chặn tài khoản Google-only | 401 kèm lời khuyên | dòng 82–86 |
| 4 | Service | So băm bcrypt | 401 cùng một câu cho sai email lẫn sai mật khẩu *ở nhánh này* | dòng 88–90 |
| 5 | Service | Bóc `passwordHash` rồi ký token | — | dòng 92–95 |

## 6.2 Quên mật khẩu (ba bước)

```mermaid
sequenceDiagram
    autonumber
    actor U as Người dùng
    participant W as Next.js /forgot-password
    participant C as AuthController
    participant S as AuthService
    participant M as MailService
    participant P as Prisma
    U->>W: nhập email
    W->>C: POST /auth/forgot-password
    C->>S: forgotPassword(dto)
    S->>P: user.findFirst({ email, isDeleted: false })
    alt không có người dùng
        S-->>W: 200 cùng câu chung (không gửi mail)
    else có
        S->>P: updateMany đánh dấu used mã cũ
        S->>P: create mã 6 số, expiresAt = now + 10 phút
        S->>M: sendResetCode(email, code)
        M-->>S: gửi Gmail
        S-->>W: 200 cùng câu chung
    end
    U->>W: nhập 6 số
    W->>C: POST /auth/verify-reset-code
    C->>S: verifyResetCode(dto)
    S->>P: findFirst theo email+code, used=false, expiresAt > now
    S-->>W: { valid: true } hoặc 400
    U->>W: mật khẩu mới
    W->>C: POST /auth/reset-password
    C->>S: resetPassword(dto)
    S->>P: kiểm mã lần nữa, đánh dấu used = true
    S->>S: UserService.updatePasswordHash (bcrypt 10)
    S-->>W: 200 "Mật khẩu đã được đặt lại"
```

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| 1 | Service | Không tiết lộ email tồn tại | — | `auth.service.ts` dòng 199–203 |
| 2 | Service | Sinh mã bằng `Math.random()` | — | dòng 206 |
| 3 | Service | Vô hiệu mã cũ chưa dùng của cùng email | — | dòng 210–213 |
| 4 | Service | Gửi email; lỗi SMTP ném ra, **không** nuốt | 500 nếu Gmail lỗi | dòng 225 |
| 5 | Service | `verifyResetCode` và `resetPassword` đều kiểm mã; bước kiểm thứ hai là lần dùng thật | 400 | dòng 230–246, 250–262 |
| 6 | Service | Đánh dấu `used` **trước** khi đổi mật khẩu | mã mất dù đổi mật khẩu lỗi | dòng 264–271 |

## 6.3 Đăng nhập Google

`googleLogin` thử `verifyIdToken` với `GOOGLE_CLIENT_ID`; nếu ném lỗi thì coi chuỗi là access token và gọi `https://www.googleapis.com/oauth2/v3/userinfo` (`auth.service.ts` dòng 120–134). Sau đó tìm theo `googleId`, rồi theo `email`: có người dùng thì gắn `googleId` + `avatarUrl` (chặn `isDeleted` trước khi gắn); không có thì tạo người dùng mới vai trò `RENTER`, không mật khẩu (`userService.createGoogleUser`). Nhánh tạo mới **không** kiểm `isDeleted` vì bản ghi chưa tồn tại.

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| 1 | Service | Xác thực token với Google | 401 "Google token không hợp lệ" | dòng 135–137 |
| 2 | Service | Thiếu `email` trong payload | 401 | dòng 139–141 |
| 3 | Service | Chặn tài khoản bị khoá trước khi liên kết | 401 | dòng 161–165 |
| 4 | Service | Gắn `googleId` vào tài khoản email có sẵn, không tạo trùng | — | dòng 166–170 |

## 6.4 Làm mới token

Web (`frontend/src/lib/axios.ts` dòng 47–89) bắt 401, xếp hàng các yêu cầu đang chờ, gọi `POST /auth/refresh` **một lần**, ghi đè token ở `localStorage` rồi phát lại. Refresh token hỏng hoặc hết hạn thì xoá token, người dùng bị đẩy về `/login`. Backend xác thực refresh bằng `JWT_REFRESH_SECRET`, **đọc lại `User` từ CSDL** (`userService.findById`, đã lọc `isDeleted`) để lấy vai trò hiện tại — nghĩa là người bị khoá có refresh token vẫn bị đẩy ra ở lần làm mới kế tiếp.

---

# 7. Quy tắc nghiệp vụ

Dẫn từ [business-rules.md](../../business-rules.md) mục 7; không chép nguyên văn.

| Mã BR | Ý chính | Code thi hành | Thi hành |
|---|---|---|---|
| `BR-USER-002` | Đăng ký công khai không được tự chọn `ADMIN` | `dto/auth.dto.ts` `RegisterDto.role` dùng `@IsEnum(Role)` | **chưa code — lỗ hổng đang mở**: gửi `role: "ADMIN"` sẽ tạo được admin |
| `BR-USER-003` | Mật khẩu tối thiểu 6 ký tự | `@MinLength(6)` ở `RegisterDto`, `ResetPasswordDto` | code (DTO), chưa test |
| `BR-USER-004` | Mật khẩu chỉ lưu dạng băm bcrypt 10 vòng, không trả API | `users.service.ts` `create`; `login`/`googleLogin` bóc `passwordHash` | code; bóc bằng destructuring, chưa `select` (`BR-DATA-003`) |
| `BR-USER-005` | Quên mật khẩu không tiết lộ email tồn tại | `forgotPassword` dòng 199–203, 227 | code, chưa test |
| `BR-USER-006` | Mã 6 số: 10 phút, dùng một lần, mã mới vô hiệu mã cũ, có giới hạn số lần thử | dòng 207, 210–213, 264–268 | **ba phần đầu có, phần giới hạn thử chưa có** |
| `BR-USER-007` | Tài khoản bị khoá không đăng nhập được kể cả qua Google | `login` dòng 75–79, `googleLogin` dòng 161–165, 185–189 | code, chưa test |
| `BR-USER-008` | Tài khoản Google không có mật khẩu | `createGoogleUser` đặt `passwordHash: null`; `login` chặn | code |
| `BR-USER-009` | Access 15 phút, refresh 7 ngày; vai trò từ token cũ tối đa 15 phút | `generateTokens` dòng 44–51; `jwt.strategy.ts` `validate` | code; **chưa xác minh** giá trị `JWT_SECRET`/`JWT_REFRESH_SECRET` trong `.env` (không được đọc theo luật) |
| `BR-USER-010` | Không hai tài khoản cùng email; liên kết Google vào tài khoản có sẵn | `users_email_key`, `users_googleId_key` + `googleLogin` dòng 153–170 | máy: ràng buộc CSDL + code |
| `BR-DATA-005` | Thiếu biến môi trường bắt buộc thì dừng | `jwt.strategy.ts` dòng 11–14 | code (chỉ `JWT_SECRET`); `JWT_REFRESH_SECRET` và `GOOGLE_CLIENT_ID`, `MAIL_USER`, `MAIL_PASS` **không** được kiểm |
| `BR-DATA-006` | Log không chứa mật khẩu, token | không có `console.log` trong `auth.service.ts` | chưa xác minh ở middleware/log toàn cục |

---

# 8. Hợp đồng API

| Method và đường dẫn | Việc | Guard | DTO vào | Mã lỗi | Gọi từ web |
|---|---|---|---|---|---|
| `POST /auth/register` | Tạo tài khoản, trả token | không | `RegisterDto` (`fullName`, `email`, `password`, `role?`) | 400, 409 email trùng | `lib/api/auth.api.ts` `register` |
| `POST /auth/login` | Đăng nhập mật khẩu | không | `LoginDto` | 401 (bốn nhánh) | `auth.api.ts` `login` |
| `POST /auth/refresh` | Đổi refresh lấy cặp token mới | không (kiểm bên trong) | `{ refreshToken }` | 401 | `auth.api.ts` `refreshToken`, `lib/axios.ts` |
| `POST /auth/google` | Đăng nhập/đăng ký Google | không | `GoogleLoginDto` `{ idToken }` | 401 | `auth.api.ts` `googleLogin` |
| `POST /auth/forgot-password` | Xin mã đặt lại | không | `ForgotPasswordDto` `{ email }` | 400 (email sai dạng); 500 nếu SMTP lỗi | `auth.api.ts` `forgotPassword` |
| `POST /auth/verify-reset-code` | Kiểm mã | không | `VerifyResetCodeDto` | 400 | `auth.api.ts` `verifyResetCode` |
| `POST /auth/reset-password` | Đặt mật khẩu mới | không | `ResetPasswordDto` | 400 | `auth.api.ts` `resetPassword` |

Tất cả đều trả `200` (controller gắn `@HttpCode(HttpStatus.OK)`, riêng `register` trả `201`). Phản hồi đăng nhập/đăng ký/Google: `{ user, accessToken, refreshToken }`, trong đó `user` **không** có `passwordHash`.

Sự kiện Socket.io: không có. Socket dùng lại access token ở `handshake.auth` (`frontend/src/hooks/useSocket.ts`, `chat.gateway.ts`) — đổi token sẽ chạm cả hai file ([ADR-009](../../architecture/decisions.md)).

---

# 9. Phân quyền

| Vai trò | Được làm | Chỗ kiểm | Tách nhiệm |
|---|---|---|---|
| Chưa đăng nhập | Gọi cả 7 endpoint `/auth/*` (trừ khi bị chặn ở nơi khác) | `auth.controller.ts` — không gắn guard | không đọc được route có `JwtGuard` |
| `RENTER` | Đăng nhập, làm mới, quên mật khẩu | `jwt.strategy.ts` trả `role` | bị `LandlordGuard`, `AdminGuard` chặn |
| `LANDLORD` | Như trên | `landlord.guard.ts` dòng 23 cho `LANDLORD` **và** `ADMIN` qua | — |
| `ADMIN` | Như trên | `admin.guard.ts` dòng 23 | không tự xoá tài khoản (chặn ở `users`) |

`Role` enum là nợ khi chuyển sang năng lực ([ADR-011](../../architecture/decisions.md), `LC-001`).

| Trường | Ai thấy | Ai không thấy | Mã BR |
|---|---|---|---|
| `User.passwordHash` | không ai qua API | mọi người | `BR-DATA-001`, `BR-DATA-003` |
| `User.googleId` | không ai qua API | mọi người | `BR-DATA-001` |
| `PasswordResetCode.code` | chỉ người nhận email | mọi người qua API | `BR-USER-005` |

Lỗ hổng cần biết: `RegisterDto` nhận `role: "ADMIN"` (`BR-USER-002`); `verifyResetCode`/`resetPassword` không giới hạn số lần thử (`BR-USER-006`); xin mã không chặn tài khoản đã bị khoá vì `findByEmail` lọc `isDeleted: false` nên mã không được gửi — đúng chiều an toàn, nhưng cũng nghĩa là người bị khoá **không** đặt lại được mật khẩu.

---

# 10. AI

Không có.

---

# 11. Màn hình

| Mã SCR | Màn | Route | Vai trò dùng | Dữ liệu gọi từ |
|---|---|---|---|---|
| `SCR-AUTH-01` | Đăng nhập (mật khẩu + Google) | `/(auth)/login` | khách | `lib/api/auth.api.ts` |
| `SCR-AUTH-02` | Đăng ký, chọn vai trò `RENTER`/`LANDLORD` | `/(auth)/register` | khách | `auth.api.ts` |
| `SCR-AUTH-03` | Quên mật khẩu ba bước (email → OTP 6 ô → mật khẩu mới) | `/(auth)/forgot-password` | khách | `auth.api.ts` |

`login/page.tsx` (227 dòng) điều hướng theo vai trò: `ADMIN` → `/admin/dashboard`, còn lại → `/`. `forgot-password/page.tsx` (327 dòng) tách ba bước bằng state `step` ∈ `email | otp | newPassword | done`, có dán OTP và tự nhảy ô. Bố cục chi tiết ở [screen-map.md](../../frontend/screen-map.md).

---

# 12. Phi chức năng

| Loại | Ngưỡng / hiện trạng | Cách kiểm | Nguồn |
|---|---|---|---|
| Hiệu năng | mỗi lần đăng nhập một `SELECT` + một `bcrypt.compare` (~100 ms ở vòng 10); quên mật khẩu thêm một lời gọi SMTP đồng bộ | chưa đo | `auth.service.ts` |
| Vòng đời token | access 15 phút, refresh 7 ngày, không danh sách thu hồi | đọc payload | `generateTokens` |
| Bảo mật — token | lưu `localStorage`, chưa HttpOnly | review, `ADR-009` | `frontend/src/lib/axios.ts` |
| Bảo mật — OTP | 10⁶ khả năng, không đếm số lần thử, không giới hạn tần suất xin mã | chưa có | `auth.service.ts` |
| Bảo mật — CSDL | `password_reset_codes` đã đồng bộ migration (`20261127000002_sync_schema_with_migrations`) | `ENG-002` / `API-001` đã đóng | [data-model.md](../../architecture/data-model.md) mục 4 |
| Dữ liệu cá nhân | email lưu trong `password_reset_codes` vĩnh viễn (không có việc dọn) | chưa có | `schema.prisma` dòng 241–251 |

---

# 13. Nợ kỹ thuật và điểm lệch

| Mã | Nội dung | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| `BR-USER-002` | `RegisterDto` nhận `role: "ADMIN"` | người lạ tự tạo tài khoản quản trị | lọc chỉ nhận `RENTER`/`LANDLORD` ở DTO hoặc service |
| `BR-USER-006` | Không đếm số lần thử mã, không giới hạn tần suất xin mã | dò 10⁶ mã; spam email | thêm cột `attempts` và chặn theo email/IP |
| `BR-DATA-005` | Chỉ `JWT_SECRET` được kiểm; `JWT_REFRESH_SECRET`, `GOOGLE_CLIENT_ID`, `MAIL_USER`, `MAIL_PASS` thiếu thì lỗi mờ ở lúc dùng | khởi động "thành công" nhưng hỏng khi gọi | kiểm cả bộ trong `ConfigModule` validate |
| `BR-DATA-003` | `login`/`googleLogin` bóc `passwordHash` sau khi đọc cả bản ghi | thêm cột nhạy cảm là tự lộ | `select` tường minh |
| `ENG-002` | `password_reset_codes` và `users.googleId` đã có migration (`20261127000002_sync_schema_with_migrations`) | Đã đóng ở M1 (`ENG-002` / `API-001`) | đã xong — xem [done/backend/db.md](../../progress/done/backend/db.md) |
| `ENG-003` | Đã có 3 file unit test (33 test: `auth.service.spec.ts`, `capabilities.spec.ts`, `guards.spec.ts`) và `AC-AUTH-001` E2E | test E2E đủ luồng còn một phần | phần E2E tích hợp còn lại theo dõi ở `ENG-003` ([todo/backend.md](../../progress/todo/backend.md)) |
| `ENG-009` | Đã chuyển guard sang năng lực (`src/auth/capabilities.ts`, `User.capabilities`, migration `20261128000006`) | `LC-001` đã chốt (`ADR-011`) | đã triển khai ở backend ([done/backend/auth.md](../../progress/done/backend/auth.md)) và web (`WEB-007`) |
| — | Không có endpoint đăng xuất, không danh sách thu hồi refresh | token còn sống tới 7 ngày sau khi "đăng xuất" | đăng xuất chỉ xoá ở trình duyệt là đủ với `ADR-009` hay cần chặn ở server — **chưa có mã, cần chủ dự án chốt** |
| — | `MailService` cấu hình cứng `service: 'gmail'`, không có chế độ thử | không test được luồng quên mật khẩu offline | thêm `MAIL_TRANSPORT` cho môi trường dev |
| — | `verifyResetCode` và `resetPassword` chép cùng một truy vấn kiểm mã | sửa một chỗ, quên chỗ kia | gom thành `findValidCode(email, code)` |
| — | `GoogleLoginDto.idToken` nhận cả access token (tên nói sai) | đọc tên tưởng id token | đổi tên thành `token` hoặc tách hai trường |
| — | `googleLogin` khai `payload: any` và tắt 3 luật `no-unsafe-*` đầu file `auth.service.ts` | che lỗi kiểu | thêm kiểu `GooglePayload` |
| — | `jwt.guard.ts` thông điệp viết sai chính tả `'Invalid or exprired token'` | câu lỗi lộ ra người dùng | sửa chữ; **chưa xác minh** web có hiện nguyên câu này không |
| — | `AdminGuard`/`LandlordGuard` `return false` khi không có `user` (không ném lỗi) | Nest trả 403 thay vì 401 | đặt `JwtGuard` trước là đủ; ghi để không sửa nhầm |
| `LC-001` | Bảng năng lực thay vai trò | đã chốt (`ADR-011`) | đã triển khai ở `ENG-009` và `WEB-007` |
| — | FR đề xuất đặt ở [features-roadmap.md](../../proposals/features-roadmap.md), bố cục màn ở [screen-map.md](../../frontend/screen-map.md) | — | — |

---

# 14. Kiểm thử

Backend hiện có 23 bộ unit test (158 test, gồm 3 suite / 33 test cho `auth`: `auth.service.spec.ts`, `capabilities.spec.ts`, `guards.spec.ts`) và 10 test E2E API ở `backend/test/app.e2e-spec.ts`; `frontend/` đã có Playwright (`WEB-003`). Phần kiểm thử E2E/tích hợp mở rộng theo mục 14 còn lại được theo dõi tại `ENG-003` ([todo/backend.md](../../progress/todo/backend.md), [ADR-016](../../architecture/decisions.md)).

| Mã AC | Kịch bản | Mức | Đã có |
|---|---|---|---|
| `AC-AUTH-001` | Đăng ký với `role: "ADMIN"` → từ chối (hoặc tạo `RENTER`) sau khi sửa `BR-USER-002` | đơn vị | chưa |
| `AC-AUTH-002` | Đăng nhập đúng → cặp token; payload access có `exp − iat = 900`, refresh `= 604800` | đơn vị | chưa |
| `AC-AUTH-003` | Đăng nhập tài khoản `isDeleted` → 401, không trả token | đơn vị | chưa |
| `AC-AUTH-004` | Đăng nhập tài khoản Google (không `passwordHash`) → 401 nhánh "dùng Google" | đơn vị | chưa |
| `AC-AUTH-005` | Không bao giờ thấy `passwordHash` trong bất kỳ phản hồi `/auth/*` | đơn vị | chưa |
| `AC-AUTH-006` | `forgot-password` với email không tồn tại và email tồn tại → cùng mã trạng thái, cùng thân | đơn vị | chưa |
| `AC-AUTH-007` | Xin mã lần hai → mã cũ trả 400 ở `verify-reset-code` | đơn vị | chưa |
| `AC-AUTH-008` | Mã hết hạn (sau 10 phút) → 400; mã đã dùng → 400 | đơn vị | chưa |
| `AC-AUTH-009` | `reset-password` đổi băm, đăng nhập bằng mật khẩu mới thành công, mật khẩu cũ thất bại | tích hợp | chưa |
| `AC-AUTH-010` | Refresh token hợp lệ → cặp mới; refresh token ký bằng `JWT_SECRET` (không phải `JWT_REFRESH_SECRET`) → 401 | đơn vị | chưa |
| `AC-AUTH-011` | Người dùng bị khoá sau khi có refresh token → `/auth/refresh` trả 401 | đơn vị | chưa |
| `AC-AUTH-012` | Thiếu `JWT_SECRET` → ứng dụng không khởi động | tích hợp | chưa |
| `AC-AUTH-013` | Google: tài khoản email có sẵn liên kết `googleId`, không tạo bản ghi mới; `users` vẫn một dòng | tích hợp | chưa |
| `AC-AUTH-014` | Google: tài khoản `isDeleted` → 401, không gắn `googleId` | đơn vị | chưa |
| `AC-AUTH-015` | `POST /auth/verify-reset-code` thử sai 20 lần vẫn không bị chặn (ghi nhận nợ `BR-USER-006`) | đơn vị | chưa |

---

# 15. Truy vết

| Tính năng (mục 2) | Mã BR | Mã AC | ADR / LC | Nợ |
|---|---|---|---|---|
| `FR-AUTH-001` | `BR-USER-002`, `BR-USER-003`, `BR-USER-004`, `BR-USER-010` | `AC-AUTH-001`, `AC-AUTH-005` | `ADR-008` | `BR-USER-002` |
| `FR-AUTH-002` | `BR-USER-004`, `BR-USER-007`, `BR-USER-008` | `AC-AUTH-003`, `AC-AUTH-004` | `ADR-008` | `BR-DATA-003` |
| `FR-AUTH-003` | `BR-USER-009` | `AC-AUTH-002` | `ADR-008` | — |
| `FR-AUTH-004` | `BR-USER-009` | `AC-AUTH-010`, `AC-AUTH-011` | `ADR-009` | — |
| `FR-AUTH-005` | `BR-USER-007`, `BR-USER-010` | `AC-AUTH-013`, `AC-AUTH-014` | `ADR-008` | tên `idToken` |
| `FR-AUTH-006`, `FR-AUTH-012` | `BR-USER-005` | `AC-AUTH-006`, `AC-AUTH-007` | — | tần suất xin mã |
| `FR-AUTH-007` | `BR-DATA-006` | — | — | Gmail cứng |
| `FR-AUTH-008`, `FR-AUTH-009` | `BR-USER-006` | `AC-AUTH-008`, `AC-AUTH-009`, `AC-AUTH-015` | — | `BR-USER-006` |
| `FR-AUTH-010` | `BR-DATA-005` | `AC-AUTH-012` | `ADR-008` | `BR-DATA-005` |
| `FR-AUTH-011` | — | — | `ADR-011`, `LC-001` | `ENG-009` |
