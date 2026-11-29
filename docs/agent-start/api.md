# Khởi động nhanh — api (backend/)

> Tệp này **sinh tự động** từ `AGENTS.md` gốc và `backend/AGENTS.md` bằng
> `node tools/gen-agent-start.ts`. Không sửa tay: sửa file nguồn rồi chạy lại.
> Đọc khi mở phiên làm việc trong `backend/`. Bản đầy đủ: [backend/AGENTS.md](../../backend/AGENTS.md).

**Stack:** NestJS 11, Prisma, PostgreSQL, JWT, Socket.io, Cloudinary, Gemini. Một backend, một frontend, không microservice ([ADR-001](../architecture/decisions.md)).

## Luật cứng chung

- **Giới hạn độ lớn và cách tách code** theo [docs/conventions/coding-rules.md](../conventions/coding-rules.md): file ≤ 500 dòng (test ≤ 800), hàm ≤ 60, component React ≤ 200, ≤ 5 tham số, lồng ≤ 4, dòng ≤ 100 ký tự (trần 120); gom code lặp lần thứ ba thành hàm/component chung. Không thêm code vào file đã vượt trần; lần tới sửa thì tách trước.
- **Gắn mã truy vết.** `// REQ: <mã>` ở hàm nghiệp vụ và đầu file màn; tên test chứa mã `AC-<MODULE>-NNN` hoặc mã `BR-<MODULE>-NNN`. Mã mới chỉ lấy theo dải đã đánh ở [docs/architecture/decisions.md](../architecture/decisions.md) và `docs/domains/`; không tự bịa mã trùng.
- **Nguồn sự thật là tài liệu, không phải SRS:** quyết định kiến trúc ở [docs/architecture/decisions.md](../architecture/decisions.md) (`ADR-NNN`), nghiệp vụ ở `docs/domains/<module>/domain.md`, quy tắc có mã ở [docs/business-rules.md](../business-rules.md). Code theo đề xuất còn "chờ chốt" trong [docs/progress/pending/](../progress/pending/README.md) thì ghi mã `ADR-NNN` trong comment.
- **Tiền không dùng số thực.** Lưu bằng Prisma `Decimal` (giá, điện, nước, cọc); trả ra API dạng chuỗi thập phân kèm đơn vị VND, không bọc `Number()` rồi tính. Đọc [docs/business-rules.md](../business-rules.md) nhóm `MONEY`.
- **Thời gian lưu UTC**, hiển thị theo `Asia/Ho_Chi_Minh`; không lưu giờ địa phương.
- **Phụ thuộc:** hỏi người dùng trước khi thêm gói mới; ghim phiên bản chính xác (không `^`, không `latest`); thêm hoặc đổi gói, image, công cụ thì cập nhật [docs/tech-stack.md](../tech-stack.md).
- **Không commit** `.env`, `.env.local`, khóa, token, mật khẩu; không đọc hay in `backend/.env`, `backend/.env.supabase`, `frontend/.env.local`.
- **Đọc có chọn lọc:** file nguồn > 200 dòng thì dùng `grep`/`Select-String` tìm symbol rồi chỉ đọc đoạn cần theo số dòng; không đọc nguyên file nguồn lớn (ví dụ `backend/src/rooms/rooms.ward-names.ts` 857 dòng dữ liệu tra cứu). Không đọc `node_modules/`, `dist/`, `.next/`, lockfile, `tsconfig.tsbuildinfo`.
- **Sổ lỗi:** review thay đổi backend, frontend hay dữ liệu thì kiểm theo tệp tương ứng trong [docs/pitfalls/](../pitfalls/README.md); luồng có giá, cọc, duyệt thì kiểm thêm [docs/business-rules.md](../business-rules.md). Sửa lỗi hoặc review bắt được lỗi kiểu mới thì thêm một dòng vào đúng mục, có nguồn; lỗi đã có dòng thì tăng "Gặp lại", từ 2 lần thì đưa lên test hoặc luật máy theo bước "Bài học" của [update-rules.md](../progress/update-rules.md) mục 4.

## Luật cứng — backend

- Cấu trúc module: `src/<module>/{<module>.module.ts,<module>.controller.ts,<module>.service.ts,dto/}`. Controller chỉ ánh xạ HTTP ↔ DTO ↔ service, không nghiệp vụ; service không import controller; một file một trách nhiệm.
- CSDL chỉ qua `PrismaService`. Không `$queryRawUnsafe`; truy vấn thô phải dùng `$queryRaw` tagged template hoặc `Prisma.sql` có tham số.
- DTO kiểm bằng `class-validator` + `class-transformer` ở biên controller; `ValidationPipe` toàn cục (`whitelist` + `transform`, `src/main.ts`) không tắt.
- Tiền: Prisma `Decimal` (`price`, `electricityCost`, `waterCost`, `deposit`); service trả DTO tiền dạng chuỗi thập phân. Không `@Type(() => Number)` cho trường tiền, không `Number(...)` trên tiền khi tính.
- Giờ: `DateTime @default(now())` lưu UTC; đổi sang `Asia/Ho_Chi_Minh` chỉ ở tầng trình bày (web).
- Phân quyền hiện là `Role` enum (`ADMIN|LANDLORD|RENTER`) + `JwtGuard`/`LandlordGuard`/`AdminGuard`; `LC-001` đã chốt (`ADR-011`) chuyển sang năng lực ở `ENG-009`, cấm thêm nhánh rẽ theo tên vai trò mới.
- Không log mật khẩu, token, email, số điện thoại đầy đủ: dùng `Logger` của Nest, không `console.log`. File đang tắt luật ESLint phải ghi `// TODO(ENG-NNN)` và mở lại khi sửa.
- Đổi `schema.prisma` thì thêm migration mới (`npx prisma migrate dev --name <hành-động>`) và cập nhật `docs/architecture/data-model.md` nếu đổi bảng.

## File đang vượt trần

| File | Dòng | Việc tách |
|---|---|---|
| `src/analytics/price-estimator.service.ts` | 661 | chưa có số |
| `src/analytics/neighborhood.service.ts` | 464 | chưa có số |
| `src/reviews/reviews.service.ts` | 380 | chưa có số |
| `src/fraud/fake-listing.service.ts`, `src/chat/chat.service.ts` | 355, 312 | chưa có số (xem `ENG-018`, `ENG-019` trước) |

Sửa lỗi trong các file trên thì tách phần vừa chạm ra file riêng trước.

## Lệnh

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
- `docker-compose.yml` dùng biến môi trường `${POSTGRES_PASSWORD}` (mẫu ở `backend/.env.example`, `ENG-006` đã xong); `backend/.env` có mật khẩu DB thật — không đọc/in, không commit.
- `schema.prisma` đã đồng bộ 7 migration (`ENG-002`/`API-001`); kiểm `npx prisma migrate diff` khi thêm migration mới.
- **Thêm route mới thì phải `npm run build` rồi khởi động lại backend** trước khi chạy E2E. `node dist/main.js` chạy code trong `dist/`, không phải `src/` — quên build thì route mới trả **404** dù code đúng và `tsc` sạch. Bẫy này đã gặp 2 lần trong một phiên (route hoá đơn, route chi phí).

## Báo xong

1. `npm run build` và `npm run lint` đạt; có test liên quan thì `npm test` đạt.
2. Hành vi mới có test (`*.spec.ts`, tên chứa `AC-<MODULE>-NNN`/`BR-<MODULE>-NNN`); cập nhật `docs/progress/done/backend/<module>.md`.

## Đọc tiếp

- Chỉ mục tài liệu: [docs/README.md](../README.md).
- Luật nghiệp vụ: [business-rules.md](../business-rules.md).
- Sổ lỗi khu vực: [pitfalls/backend.md](../pitfalls/backend.md).
- Việc đang làm: [progress/todo/backend.md](../progress/todo/backend.md).
