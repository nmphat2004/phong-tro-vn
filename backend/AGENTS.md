# AGENTS.md — backend (`backend/`)

Luật chung ở [AGENTS.md](../AGENTS.md) gốc; file này chỉ thêm phần riêng của backend. Áp dụng cả khi sửa `backend/prisma/` và `docker-compose.yml` ở gốc repo.

## Đọc trước (theo thứ tự)

1. [docs/progress/todo/backend.md](../docs/progress/todo/backend.md): việc đang ưu tiên, việc agent khác đang làm.
2. `docs/domains/<module>/domain.md` của module sắp sửa: nghiệp vụ, hợp đồng API, quy tắc `BR-<MODULE>-NNN`.
3. [docs/architecture/data-model.md](../docs/architecture/data-model.md) khi đụng Prisma.
4. Lỗi hay gặp: [docs/pitfalls/backend.md](../docs/pitfalls/backend.md), [docs/pitfalls/database.md](../docs/pitfalls/database.md), [docs/pitfalls/business.md](../docs/pitfalls/business.md).

Phạm vi sửa: `backend/src/<module>/`, `backend/prisma/{schema.prisma,migrations,seed.ts}` (thêm migration mới, không sửa migration đã chạy). Không sửa `backend/.env`, `backend/.env.supabase`, `frontend/`; muốn đổi `docs/architecture/`, `docs/conventions/` thì ghi đề xuất vào [docs/progress/pending/tech.md](../docs/progress/pending/tech.md).

## Luật cứng
<!-- start:hard-rules -->

- Cấu trúc module: `src/<module>/{<module>.module.ts,<module>.controller.ts,<module>.service.ts,dto/}`. Controller chỉ ánh xạ HTTP ↔ DTO ↔ service, không nghiệp vụ; service không import controller; một file một trách nhiệm.
- CSDL chỉ qua `PrismaService`. Không `$queryRawUnsafe`; truy vấn thô phải dùng `$queryRaw` tagged template hoặc `Prisma.sql` có tham số.
- DTO kiểm bằng `class-validator` + `class-transformer` ở biên controller; `ValidationPipe` toàn cục (`whitelist` + `transform`, `src/main.ts`) không tắt.
- Tiền: Prisma `Decimal` (`price`, `electricityCost`, `waterCost`, `deposit`); service trả DTO tiền dạng chuỗi thập phân. Không `@Type(() => Number)` cho trường tiền, không `Number(...)` trên tiền khi tính.
- Giờ: `DateTime @default(now())` lưu UTC; đổi sang `Asia/Ho_Chi_Minh` chỉ ở tầng trình bày (web).
- Phân quyền hiện là `Role` enum (`ADMIN|LANDLORD|RENTER`) + `JwtGuard`/`LandlordGuard`/`AdminGuard`. Chưa có năng lực (capability): không thêm nhánh rẽ theo tên vai trò mới; đề xuất chuyển sang năng lực chờ chốt ở [docs/progress/pending/tech.md](../docs/progress/pending/tech.md).
- Không log mật khẩu, token, email, số điện thoại đầy đủ: dùng `Logger` của Nest, không `console.log`. File đang tắt luật ESLint phải ghi `// TODO(ENG-NNN)` và mở lại khi sửa.
- Đổi `schema.prisma` thì thêm migration mới (`npx prisma migrate dev --name <hành-động>`) và cập nhật `docs/architecture/data-model.md` nếu đổi bảng.
<!-- end:hard-rules -->

## File đang vượt trần (không thêm code mới)

| File | Dòng | Việc tách |
|---|---|---|
| `src/rooms/rooms.service.ts` | 1.883 | `ENG-001` (tách trước khi sửa bất cứ gì) |
| `src/analytics/price-estimator.service.ts` | 661 | chưa có số |
| `src/analytics/neighborhood.service.ts` | 464 | chưa có số |
| `src/reviews/reviews.service.ts` | 380 | chưa có số |
| `src/fraud/fake-listing.service.ts`, `src/chat/chat.service.ts` | 355, 312 | chưa có số (xem `ENG-018`, `ENG-019` trước) |

Sửa lỗi trong các file trên thì tách phần vừa chạm ra file riêng trước.

## Lệnh (chạy trong `backend/`)

```powershell
npm run start:dev                      # cổng PORT trong .env, mặc định 8080
npm run build                          # nest build
npm run lint                           # eslint --fix (cấu hình eslint.config.mjs)
npm test                               # jest unit: src/**/*.spec.ts
npm run test:e2e                       # test/jest-e2e.json (hiện chỉ có app.e2e-spec.ts)
npx prisma migrate dev --name <tên>    # tạo migration sau khi sửa schema
npx prisma db seed                     # chạy prisma/seed.ts
```

## Bẫy hay gặp

- `chat.gateway.ts` tắt 5 luật ESLint (`no-floating-promises`, `no-unsafe-*`, `require-await`) và dùng `console.log`: không chép mẫu này.
- `docker-compose.yml` hardcode mật khẩu Postgres; `backend/.env` có mật khẩu DB thật — không đọc/in, không commit. Chuyển sang biến môi trường: `DOC-003`/`ENG-006` (chờ người dùng).
- `schema.prisma` có thể lệch migration đã commit (`password_reset_codes` thêm sau migration init): kiểm `npx prisma migrate diff` trước khi tin schema.

## Báo xong

1. `npm run build` và `npm run lint` đạt; có test liên quan thì `npm test` đạt.
2. Hành vi mới có test (`*.spec.ts`, tên chứa `AC-<MODULE>-NNN`/`BR-<MODULE>-NNN`); cập nhật `docs/progress/done/backend/<module>.md`.
