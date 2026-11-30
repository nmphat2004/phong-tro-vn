# Đã làm — backend — infra

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Redis tuỳ chọn cho rate limit và cache trạng thái tài khoản (`API-008`, `ENG-040`)

- Việc: hai thứ giữ trạng thái trong bộ nhớ tiến trình đều **sai khi chạy nhiều hơn một instance backend**:
  - **Rate limit**: mỗi instance đếm riêng nên `limit: 100/phút` thành `100 × số instance`. Kẻ dò mật khẩu chỉ cần gửi đều cho các instance là vượt. Rate limit đếm cục bộ thì **không phải** rate limit.
  - **Cache trạng thái tài khoản**: `invalidate()` chỉ xoá cache ở instance đã xử lý request khoá; instance khác vẫn cho token của người vừa bị khoá sống tới 60 giây.
- Làm gì:
  - `common/redis.module.ts`: `RedisModule` **`@Global()`**, tạo client từ `REDIS_URL`; **không có biến đó thì trả `null`** và mọi thứ chạy bằng bộ nhớ. Nhờ vậy dev, test và CI **không cần dựng Redis**, người mới clone repo chạy được ngay (giữ tinh thần `LC-004` nhưng đã sẵn đường bật).
  - `common/redis-throttler.storage.ts`: `ThrottlerStorage` dùng Redis. `INCR` + `PEXPIRE NX` — `NX` để **không** gia hạn cửa sổ mỗi lần đếm (gia hạn mỗi lần thì client gửi đều sẽ không bao giờ hết cửa sổ, giới hạn thành vô nghĩa). Redis lỗi hoặc đang `connecting` thì **rơi về bộ nhớ**: thà rate limit yếu hơn còn hơn API ngừng phục vụ.
  - `JwtStrategy`: có Redis thì đọc/ghi `account-state:<userId>`; `isActiveInRedis()` trả **ba** trạng thái (`true`/`false`/`null`) — coi "Redis lỗi" là "tài khoản bị khoá" sẽ đá mọi người dùng ra khi Redis sập. `invalidate()` xoá cả bộ nhớ **và** Redis.
  - `docker-compose.yml`: thêm service `redis:7-alpine`, cổng chỉ mở trên `127.0.0.1`, ghi rõ cách bật và cảnh báo phải `--requirepass` nếu deploy ra ngoài.
- **Lỗi tự gây ra và tự phát hiện (`PIT-112`)**: bản đầu tôi khai `RedisModule` **không** `@Global()`. `AppModule` import nó nên khoá `throttle:*` xuất hiện trong Redis, trông như đã xong — nhưng `AuthModule` không thấy provider, `REDIS_CLIENT` thành `null` **không báo lỗi** (vì có `@Optional()`), nên cache tài khoản vẫn nằm trong bộ nhớ. Chỉ phát hiện khi chạy `redis-cli KEYS "account-state:*"` và thấy **rỗng**.
- Mã: `API-008`, `ENG-040`; `AC-THROTTLE-001…006`, `AC-AUTH-050…054`
- File: `backend/src/common/{redis.module.ts,redis-throttler.storage.ts,redis-throttler.storage.spec.ts}`, `backend/src/auth/strategies/jwt.strategy.ts`, `backend/src/app.module.ts`, `docker-compose.yml`, `backend/package.json` (`ioredis@5.4.1`, ghim chính xác)
- Kiểm: `npx tsc --noEmit` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **721 test** đạt; `npm run test:e2e` **118/118** đạt; `npx nest build` đạt. **Kiểm với Redis thật** (`docker compose up -d redis`, `REDIS_URL=redis://127.0.0.1:6379`): `redis-cli KEYS` thấy `throttle:default:*` và `account-state:<uuid>` = `active`; `PUT /admin/users/:id/ban` làm khoá `account-state:*` biến mất (`EXISTS` 1 → 0); tài khoản bị khoá nhận `401` ở cả `/auth/login` lẫn route có token.
- Commit: `feat(infra): Redis tuỳ chọn cho rate limit và cache tài khoản`
- Còn lại: chưa kiểm tình huống **nhiều instance thật** (cần dựng 2 bản + load balancer); chưa có metric/log khi Redis mất kết nối kéo dài.

### Giới hạn tần suất bằng `@nestjs/throttler` (DeepSeek Harness)

- Việc: thêm `@nestjs/throttler` ghim `6.4.0` (chủ dự án đồng ý), đăng ký `ThrottlerGuard` toàn cục với 100 request/phút mỗi IP, siết riêng bằng `@Throttle`: `POST /auth/login` 10 lần/phút, `POST /auth/forgot-password` 3 lần/phút (mỗi lần gửi là một email thật). Trước đây thử mật khẩu và phát OTP không giới hạn.
- Mã: `API-008`; `PIT-704`, `AC-AUTH-011`
- File: `backend/package.json`, `backend/src/app.module.ts`, `backend/src/auth/auth.controller.ts`, `backend/test/rate-limit.e2e-spec.ts`
- Kiểm: `npx tsc --noEmit` exit 0; `npm test` 23 suite / 158 test đạt; `npm run test:e2e` **11/11 đạt** — test mới gọi `POST /auth/login` 12 lần và xác nhận 10 lần đầu `401`, lần sau `429`
- Commit: chưa commit
- Còn lại: bộ đếm trong bộ nhớ một tiến trình, chạy nhiều instance thì mỗi instance đếm riêng — cần store dùng chung (Redis) khi deploy nhiều bản
