# Đã làm — backend — infra

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Giới hạn tần suất bằng `@nestjs/throttler` (DeepSeek Harness)

- Việc: thêm `@nestjs/throttler` ghim `6.4.0` (chủ dự án đồng ý), đăng ký `ThrottlerGuard` toàn cục với 100 request/phút mỗi IP, siết riêng bằng `@Throttle`: `POST /auth/login` 10 lần/phút, `POST /auth/forgot-password` 3 lần/phút (mỗi lần gửi là một email thật). Trước đây thử mật khẩu và phát OTP không giới hạn.
- Mã: `API-008`; `PIT-704`, `AC-AUTH-011`
- File: `backend/package.json`, `backend/src/app.module.ts`, `backend/src/auth/auth.controller.ts`, `backend/test/rate-limit.e2e-spec.ts`
- Kiểm: `npx tsc --noEmit` exit 0; `npm test` 23 suite / 158 test đạt; `npm run test:e2e` **11/11 đạt** — test mới gọi `POST /auth/login` 12 lần và xác nhận 10 lần đầu `401`, lần sau `429`
- Commit: chưa commit
- Còn lại: bộ đếm trong bộ nhớ một tiến trình, chạy nhiều instance thì mỗi instance đếm riêng — cần store dùng chung (Redis) khi deploy nhiều bản
