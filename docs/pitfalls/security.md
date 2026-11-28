# Sổ lỗi — Bảo mật

> **Tóm tắt:** Lỗi đã thấy thật: `backend/.env` giữ mật khẩu CSDL (đã chuyển sang `${POSTGRES_PASSWORD}`, cần xoay mật khẩu cũ), `docker-compose.yml` từng hardcode mật khẩu `2004`, `backend/.env.supabase` từng được git theo dõi (đã gỡ index), JWT lưu trong `localStorage` (rủi ro XSS), OTP lưu chữ thường và không giới hạn số lần thử, không có rate limit. Mỗi dòng dẫn `file:dòng` đã kiểm.
> **Đọc khi:** Mọi lần review bảo mật, hoặc khi chạm `.env`, token, OTP, phân quyền, trước khi đưa lên máy chủ.
> **Không cần đọc nếu:** Sửa giao diện tĩnh không chạm dữ liệu người dùng.

Cách ghi dòng mới và bậc thi hành: [README.md](README.md). Mã trong dải `PIT-401…499`.

Không đọc hay in nội dung `backend/.env`, `backend/.env.supabase`, `frontend/.env.local`. Các dòng dưới dựa trên `git status`, `git ls-files`, `.gitignore` và đọc code.

## Bí mật trong repo

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-401 | `docker-compose.yml` hardcode `POSTGRES_PASSWORD: 2004` (ngắn, dễ đoán) | Mật khẩu CSDL nằm trong lịch sử git vĩnh viễn; ai đọc repo cũng biết mật khẩu mặc định và thử trên server | Đã sửa ở `ENG-006`: `environment: POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}` đọc từ `.env`; vẫn phải xoay mật khẩu cũ trong lịch sử git và xóa khỏi `README.md:206` (`DOC-003`) | `docker-compose.yml:9` | ghi | 0 |
| PIT-402 | `backend/.env` đã bị `.gitignore` bỏ qua, nhưng **không có `.env.example`**, nên không ai biết cần biến nào | Người mới (hoặc agent) tạo `.env` bằng cách chép từ README kèm mật khẩu yếu; khi triển khai phải đoán biến | Đã sửa ở `ENG-006`: `backend/.env.example` chỉ có tên biến và giá trị mẫu; biến mới phải thêm vào đó | `.gitignore` (dòng `.env`); `backend/.env.example` | ghi | 0 |
| PIT-403 | `backend/.env.supabase` **đang được git theo dõi** (`git ls-files` liệt kê), trong khi `.gitignore` có `.env.*.local` chứ không có mẫu `.env*` | File nối tới CSDL Supabase nằm trong repo; nếu có chuỗi kết nối kèm mật khẩu thì đã lộ, phải xoay khóa trên Supabase | Đã sửa ở `ENG-006`: `git rm --cached backend/.env.supabase`; `.gitignore` dùng `.env*` (trừ `.env.example`); vẫn phải xoay mật khẩu vì file từng được theo dõi | `git ls-files` (không còn `backend/.env.supabase`); `.gitignore` | ghi | 0 |
| PIT-404 | `chat.gateway.ts` đặt CORS `origin: process.env.FRONTEND_URL`; biến không đặt thì `origin` là `undefined` và Socket.io cho mọi origin | Quên biến ở production là mở WebSocket từ bất kỳ trang nào | Thiếu biến thì từ chối khởi động thay vì im lặng cho qua; kiểm cùng `main.ts:9` (`app.enableCors`) | `backend/src/chat/chat.gateway.ts:21`; `backend/src/main.ts:9` | ghi | 0 |

## Token và phiên

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-405 | Access token **và refresh token** lưu trong `localStorage` ở hai nơi (interceptor axios và Zustand store); `useSocket` gửi access token qua `auth.token` | XSS đọc `localStorage` là lấy refresh token 7 ngày, chiếm tài khoản lâu dài, không thu hồi được | Chuyển refresh token sang cookie `HttpOnly; Secure; SameSite=Strict` do backend đặt; access token giữ trong bộ nhớ; viết lại interceptor | `frontend/src/lib/axios.ts:26`, `:68`, `:78-79`, `:88-89`; `frontend/src/stores/auth.store.ts:25-26`, `:29-30`; `frontend/src/hooks/useSocket.ts:29` | ghi | 0 |
| PIT-406 | Refresh token không thu hồi được (không bảng `refresh_tokens`, không `jti`): `refreshToken()` chỉ verify JWT rồi phát token mới | Đăng xuất trên máy khác không vô hiệu được token đã lộ; đổi mật khẩu không kết thúc phiên | Bảng `refresh_tokens` (`id`, `userId`, `jti`, `expiresAt`, `revokedAt`, `userAgent`); verify = `jti` còn sống; đổi mật khẩu thì revoke hết | `backend/src/auth/auth.service.ts:98-111` | ghi | 0 |
| PIT-407 | `generateTokens` ký `role` vào payload; `JwtStrategy.validate` trả `{id, email, role}` nguyên từ payload, không đọc lại CSDL | Admin hạ quyền, khóa tài khoản hay người dùng đổi vai trò vẫn giữ quyền cũ tới hết hạn token 15 phút | `JwtStrategy.validate` gọi `userService.findById(payload.sub)` (đã lọc `isDeleted: false`) và lấy `role` tươi; hoặc token 5 phút + kiểm quyền tươi cho lệnh ghi nhạy cảm | `backend/src/auth/auth.service.ts:41-53`; `backend/src/auth/strategies/jwt.strategy.ts:22-24`; `backend/src/users/users.service.ts:23-36` | ghi | 0 |

## Đăng nhập, đăng ký, OTP

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-408 | Quên mật khẩu: OTP 6 số sinh bằng `Math.random()`, lưu chữ thường vào `password_reset_codes.code`; `verifyResetCode`/`resetPassword` cho thử **không giới hạn** (chỉ `findFirst`) | Dò 1 triệu mã trong 10 phút (không có rate limit: PIT-409) để chiếm tài khoản bất kỳ ai biết email; đọc DB là biết ngay mã | `crypto.randomInt(100000, 1000000)`; lưu `bcrypt`/`sha256` của mã; cột `attempts` khóa sau 5 lần sai; vô hiệu mã cũ (đã có) | `backend/src/auth/auth.service.ts:206`, `:216-222`, `:230-246`, `:248-262`; `backend/prisma/schema.prisma:241-250` | ghi | 0 |
| PIT-409 | Không có giới hạn tần suất ở bất kỳ route nào: `POST /auth/forgot-password` gửi email mỗi lần gọi, `POST /auth/login` so mật khẩu không giới hạn | Spam email tốn tiền, dùng email người khác để làm phiền, thử mật khẩu hàng loạt (credential stuffing) | `@nestjs/throttler` (hỏi chủ dự án trước khi thêm gói) hoặc bộ đếm trong CSDL theo `(email, IP, cửa sổ thời gian)`; ưu tiên `forgot-password` và `login` (`API-008`) | `backend/src/auth/auth.controller.ts:18-59`; `backend/src/main.ts` (không có `ThrottlerModule`) | ghi | 0 |
| PIT-410 | `login` phân biệt "Email không tồn tại", "Tài khoản đã bị khóa", "Sai tài khoản hoặc mật khẩu", "tài khoản Google" — trong khi `forgotPassword` cố ý trả chung một câu | Dò được email nào đã có tài khoản, email nào đã bị khóa; dùng để nhắm phishing | Trả chung `Sai email hoặc mật khẩu`; báo "dùng Google" chỉ sau khi xác thực được, qua luồng riêng | `backend/src/auth/auth.service.ts:70-86` | ghi | 0 |
| PIT-411 | `toggleUserBan` chỉ đổi `isDeleted`; chỉ `login`/`googleLogin` kiểm cờ này (`auth.service.ts:75`, `:161`, `:185`), guard kiểm request không đọc CSDL | Khóa tài khoản kẻ xấu vẫn cho họ đăng tin, chat, đánh giá thêm 15 phút | Cùng bản sửa với PIT-407: `validate` đọc CSDL, không thấy user thì ném `UnauthorizedException` | `backend/src/admin/admin.service.ts:74-85`; `backend/src/auth/auth.service.ts:75` | ghi | 0 |

## Dữ liệu cá nhân

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-412 | IP người viết review lưu nguyên văn trong `Review.ipAddress` (`@Ip()` của Nest), không có thời hạn xóa | Dữ liệu cá nhân lưu vô thời hạn; luật chống đánh giá ảo chỉ cần IP trong 24 giờ | Job xóa/băm sau 90 ngày (`LC-010`); `select` không lấy `ipAddress` khi trả API | `backend/src/reviews/reviews.controller.ts:51`, `:64`; `backend/prisma/schema.prisma:134` | ghi | 0 |
| PIT-413 | `findOne` phòng công khai trả `owner.phone` cho mọi người, kể cả người chưa đăng nhập | Chủ phòng bị gọi làm phiền; số điện thoại là dữ liệu cá nhân | Chỉ trả `phone` khi người xem đã đăng nhập và có hội thoại với chủ phòng, hoặc thay bằng nút "Liên hệ qua chat" | `backend/src/rooms/rooms.service.ts:42-78` (`findOne`, `select` gồm `phone`) | ghi | 0 |

## Chưa xác minh

- Nội dung `backend/.env.supabase` không đọc; PIT-403 ghi theo `git ls-files`, **chưa xác minh** file chứa chuỗi kết nối có mật khẩu hay chỉ biến rỗng.
- PIT-401: **chưa xác minh** `backend/.env` dùng cùng mật khẩu `2004` với docker-compose; README (`:206`) ghi vậy, không kiểm file thật.
- PIT-413: **chưa xác minh** giao diện hiện có hiển thị số điện thoại cho khách chưa đăng nhập hay không; ghi theo payload API.
