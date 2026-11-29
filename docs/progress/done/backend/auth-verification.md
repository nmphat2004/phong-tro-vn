# Đã làm — backend — auth (xác minh tài khoản)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Xác minh tài khoản để mở hạn mức đăng tin (DeepSeek Harness)

- Việc: `ENG-039`. **Đây là chặn thật của `FR-ROOM-011`**: `BR-ROOM-012` cho tài khoản **đã xác minh** đăng 10 tin, chưa xác minh 3 tin — nhưng trước đó **không có đường nào** bật `users.isVerified` qua API, nên hạn mức 10 không ai chạm tới được, chỉ sửa tay trong CSDL mới có. Đã thêm bảng `verification_codes` (mã **băm bcrypt**, đếm `attempts`, `expiresAt`, unique một phần bảo đảm một mã còn sống mỗi mục đích) và `VerificationService` với 3 endpoint: `POST /auth/verification/request` (gửi mã 6 số tới email), `POST /auth/verification/confirm` (nhập mã → bật `isVerified` **trong một transaction** cùng việc đóng mã), `GET /auth/verification/status` (trạng thái + hạn mức đi kèm).
- **Quyết định:** dùng **email** chứ không SMS — dự án đã có `MailService` và luồng OTP quen thuộc (băm, đếm lần thử, hết hạn). Thêm nhà cung cấp SMS là thêm chi phí và hợp đồng mới, chưa cần ở giai đoạn này.
- **Chống dò mã:** tối đa 5 lần nhập sai rồi mã bị vô hiệu (10⁶ mã mà cho dò thoải mái thì phá được); câu báo lỗi nói còn mấy lần thử. Xin mã mới thì mã cũ bị đóng ngay, không để hai mã cùng sống.
- Mã: `ENG-039`; `BR-ROOM-012`, `AC-VERIFY-001…008`
- File: `backend/prisma/schema.prisma`, migration `20261129000005_add_verification_codes`, `backend/src/auth/{verification.service.ts,verification.service.spec.ts,verification.controller.ts,mail.service.ts,auth.module.ts}`, `backend/test/verification.e2e-spec.ts`
- Kiểm: migrate 25/25 áp Supabase; `npx jest src/auth/verification` **17/17**; `npm test` 34 suite / **319 test**; `npm run test:e2e` **88/88** — ca quan trọng nhất kiểm chuỗi thật: trước xác minh `limit = 3`, xác minh xong `limit = 10` và `GET /rooms/quota` cũng thấy thay đổi; `npx eslint src --max-warnings=0` + `npx tsc --noEmit` sạch
- Commit: chưa commit
- Còn lại: (1) **chưa có màn web** để bấm xác minh (API sẵn, cần nút trong `/profile`); (2) `MailService` dùng Gmail SMTP với `MAIL_USER`/`MAIL_PASS` — nếu môi trường chưa cấu hình thì gửi mã sẽ lỗi và người dùng nhận thông báo "Không gửi được email xác minh" (đúng hành vi, không nuốt lỗi); (3) chưa có hạn mức riêng cho nhiều lần xin mã mỗi ngày — mới chỉ dựa vào rate limit toàn cục của `API-008`.
