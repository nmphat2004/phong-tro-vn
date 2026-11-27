# Luật viết code

Áp dụng cho mọi người và mọi agent khi viết code trong repo (`backend/`, `frontend/`, `packages/`). Luật kiến trúc (Prisma là đường CSDL duy nhất, không nghiệp vụ ở frontend, phân quyền…) ở [AGENTS.md](../../AGENTS.md); luật đặt tên ở [naming.md](naming.md); file này lo độ lớn, cách tách và chất lượng code.

Hai mức: **mục tiêu** (nên đạt) và **trần** (không được vượt; vượt thì phải tách trước khi báo xong). Ngoại lệ phải ghi lý do bằng comment `// LIMIT: <lý do>` ngay trên hàm hoặc đầu file, và reviewer phải đồng ý.

## 1. Giới hạn độ lớn

<!-- start:limits -->
| Đối tượng | Mục tiêu | Trần |
|---|---|---|
| File code TS, TSX (không tính test) | ≤ 300 dòng | 500 dòng |
| File test (`*.spec.ts`, `*.test.ts`, `test/*.e2e-spec.ts`) | ≤ 500 dòng | 800 dòng |
| Hàm, method (không phải component) | ≤ 40 dòng thân | 60 dòng |
| Component React (cả JSX) | ≤ 120 dòng | 200 dòng |
| Hàm test (một `it(…)`) | ≤ 60 dòng | 100 dòng; dài hơn thì viết dạng bảng |
| Tham số của hàm | ≤ 4 | 5; nhiều hơn thì gom vào object tham số |
| Độ lồng (if/for/switch/callback lồng nhau) | ≤ 3 cấp | 4 cấp |
| Độ phức tạp vòng | ≤ 10 | 15 |
| Độ dài dòng | ≤ 100 ký tự | 120 ký tự (chuỗi URL, import, bảng dữ liệu được phép dài hơn) |
| DTO (`dto/*.dto.ts`) | một nhóm trường | 300 dòng; nhiều hơn thì tách theo luồng (`create-room.dto.ts`, `search-room.dto.ts`) |
| Một migration Prisma | Một thay đổi logic (schema hoặc dữ liệu) | Không sửa migration đã chạy; migration mới nhỏ, một việc |
| File route (`src/app/**/page.tsx`) | ≤ 150 dòng (chỉ ráp, không JSX lồng sâu) | 500 dòng; phần lớn JSX đưa vào `_components/` cạnh route |
| Tài liệu Markdown | — | 1.800 dòng ([docs-rules.md](docs-rules.md) mục 4) |
<!-- end:limits -->

**Không áp dụng** cho code sinh tự động: `@prisma/client` (`node_modules/.prisma`), `next-env.d.ts`, lockfile, `tsconfig.tsbuildinfo`.

Dòng tính cả comment và dòng trống. Thân hàm tính từ dòng sau `{` mở tới dòng trước `}` đóng.

**File đang vượt trần** (có từ trước luật này): không thêm code vào các file này; lần tới sửa thì tách trước. Danh sách theo khu vực ở [../backend/AGENTS.md](../../backend/AGENTS.md) và [../frontend/AGENTS.md](../../frontend/AGENTS.md), việc tách có mã `ENG-NNN`/`WEB-NNN` ở [../progress/todo/](../progress/todo/README.md).

## 2. Khi nào tách, tách thế nào

**Tách hàm khi:** vượt giới hạn ở mục 1; có comment kiểu "bước 1… bước 2…" trong thân (mỗi bước là một hàm); một đoạn cần tên mới hiểu được; cùng một khối có cả đọc dữ liệu, xử lý và ghi (tách ba việc).

**Tách file khi:** vượt trần; file có hai nhóm chức năng không gọi lẫn nhau; một service có nhiều nhóm truy vấn thì tách theo nhóm hành vi (`rooms.search.ts`, `rooms.write.ts` — file riêng cùng module, service gốc gọi lại); component có phần con dùng lại hoặc có state riêng thì tách ra `_components/` của route.

**Dùng lại (DRY) theo luật ba lần:** lần đầu viết thẳng, lần hai chấp nhận lặp, lần ba bắt buộc gom thành hàm chung. Không chép–dán khối quá 10 dòng sang chỗ thứ hai; nếu buộc phải chép, ghi `// DUP: <file gốc>` và thêm việc vào [../progress/todo/](../progress/todo/README.md). Đừng gom sớm hai đoạn chỉ giống về hình mà khác về nghĩa nghiệp vụ.

**Đặt code dùng chung ở đâu:**

| Phạm vi dùng | Backend | Frontend |
|---|---|---|
| Trong một file | Hàm không export cùng file | Hàm cùng file |
| Trong một module | File riêng trong module (`rooms.mapper.ts`, `rooms.policy.ts`) | File cạnh component, hoặc `_components/` của route |
| Nhiều module trong backend | `backend/src/common/` chỉ cho hàm thuần (ngày, mã lỗi); không chứa nghiệp vụ một module | — |
| Nhiều màn trong web | — | `frontend/src/components/ui/` (shadcn), `frontend/src/lib/` (hàm), `frontend/src/hooks/` (hook) |
| Cả backend và web | `packages/@phongtro/<tên>` — kiểu DTO, enum, hằng số, hàm tiền thuần | cùng gói |

Không tạo `utils.ts`, `helpers.ts`, `common/` chứa đủ thứ: tên file phải nói nó làm gì (`money-format.ts`, `room-policy.ts`).

**Một file, một trách nhiệm.** Backend: controller chỉ ánh xạ, service giữ nghiệp vụ, DTO khai kiểu vào ra. Frontend: `page.tsx` chỉ ráp và lấy dữ liệu; component trình bày nhận props; logic hiển thị dùng lại nằm trong `lib/`.

## 3. Luật chung mọi ngôn ngữ

- **Tên rõ nghĩa**, tiếng Anh trong code, theo [naming.md](naming.md). Không viết tắt khó hiểu (`mbr`, `tmp2`); biến boolean bắt đầu bằng `is`, `has`, `can`.
- **Không số ma thuật.** Hằng có tên (`maxRoomImages = 10`) kèm mã `BR-…` nếu đến từ [../business-rules.md](../business-rules.md); tham số vận hành đọc từ `ConfigService` (`backend/src`) hoặc `process.env.NEXT_PUBLIC_*` (`frontend/`).
- **Comment giải thích vì sao**, không kể lại code làm gì. Hàm, kiểu export có doc comment một câu. Hàm nghiệp vụ có `// REQ: <mã>`; code theo đề xuất chờ chốt có mã `ADR-NNN` (xem `docs/progress/pending/`).
- **TODO có địa chỉ:** `// TODO(ENG-005): …` hoặc `// TODO(WEB-003): …` (mã việc ở [../progress/todo/](../progress/todo/README.md)). Không để `TODO` trống.
- **Không code chết:** không để code bị comment, hàm không ai gọi, cờ không còn dùng. Git đã lưu lịch sử.
- **Kiểm đầu vào ở biên** (controller, route handler), báo lỗi sớm và trả về sớm (guard clause) thay vì lồng `if`.
- **Không bí mật trong code, log, test:** đọc từ env; log không chứa mật khẩu, token, email hay số điện thoại đầy đủ.
- **Thời gian lưu UTC**, hiển thị theo `Asia/Ho_Chi_Minh`; **tiền không dùng float** (`Decimal` ở Prisma, chuỗi thập phân ở API và TS).
- **Bất biến tiền, cọc, đánh giá, chống trùng viết thêm test**: mô tả luật như "tổng chi phí = giá thuê + điện + nước + phí cố định", "cọc ≥ 0", "một người một đánh giá mỗi phòng", rồi để test sinh ca nếu có thư viện; chưa có thì viết bảng ca trong `*.spec.ts`. Tên test chứa `BR-<MODULE>-NNN` chỉ khi đúng nghĩa.
- **Mỗi thay đổi hành vi có test** (từ khi dựng test; backend hiện chưa có test thật, việc dựng ở `ENG-008`). Sửa lỗi thì thêm test tái hiện lỗi trước.
- **Dữ liệu test tách khỏi code thật**: dùng `backend/prisma/seed.ts` hoặc fixture `test/fixtures/*.json` cạnh test, không dựng cứng chuỗi lớn trong test.
- **Phụ thuộc mới:** hỏi người dùng, ghim phiên bản chính xác, cập nhật [../tech-stack.md](../tech-stack.md).

## 4. TypeScript chung và backend (NestJS + Prisma)

- Mọi file TypeScript mới không dùng `any`; `unknown` rồi thu hẹp. `backend/tsconfig.json` đang tắt `noImplicitAny` — file mới vẫn phải gõ kiểu rõ ràng; bật lại `strict` là việc `ENG-009`.
- Không `@ts-ignore`; cần thì `@ts-expect-error` kèm lý do một dòng.
- **NestJS:** mỗi module một thư mục `src/<module>/` với `<module>.module.ts`, `<module>.controller.ts`, `<module>.service.ts`, `dto/`. Phụ thuộc tiêm qua constructor (`private readonly prisma: PrismaService`), không `new` trực tiếp service khác. Đăng ký module mới trong `src/app.module.ts`.
- **Controller:** chỉ đọc tham số, gọi service và trả kết quả; gắn `@UseGuards` ở controller hoặc từng route; không đặt truy vấn Prisma, không đặt rẽ nhánh nghiệp vụ. Service không import controller, không đọc `Request`/`Response` của Express trừ khi thật cần.
- **DTO:** mọi trường vào có decorator `class-validator` (`@IsString`, `@IsNumber`, `@IsOptional`, `@IsEnum`); trường tiền dùng `@IsDecimal`/`@Matches` cho chuỗi thập phân, không `@Type(() => Number)`. `ValidationPipe` toàn cục (`src/main.ts`) bật `whitelist`, `transform`: không tắt, không nới `whitelist`.
- **Prisma:** truy vấn trong `PrismaService` (`src/prisma/prisma.service.ts`); gom nhiều bước ghi trong `prisma.$transaction`. Không `$queryRawUnsafe`; `$queryRaw` chỉ với tagged template hoặc `Prisma.sql` có tham số. Giao dịch ngắn, không gọi mạng (Cloudinary, email, geocoding) bên trong giao dịch.
- **Lỗi:** ném `BadRequestException`, `NotFoundException`, `ForbiddenException`… của Nest với thông điệp tiếng Việt cho người dùng khi lỗi nghiệp vụ; không trả chuỗi lỗi thô của Prisma ra ngoài (ghi log, trả mã lỗi chung).
- **Log:** `Logger` của Nest (`new Logger(RoomsService.name)`), có ngữ cảnh, không log dữ liệu cá nhân. Không `console.log` trong code mới.
- **Socket.io:** handler trong `chat.gateway.ts` kiểm quyền như HTTP (cùng guard hoặc cùng hàm kiểm), không tin `payload` do client gửi.
- **Test backend:** jest, đặt `*.spec.ts` cạnh service (`rooms.service.spec.ts`); e2e ở `backend/test/*.e2e-spec.ts` dùng `Test.createTestingModule`. Không gọi dịch vụ ngoài thật trong test: mock `PrismaService`, Cloudinary, mail.

## 5. Frontend (Next.js + React)

- `strict` đã bật ở `frontend/tsconfig.json`: không `any`, không `!` ép non-null, không `@ts-ignore`.
- Server Component mặc định; `'use client'` chỉ ở component có tương tác, đặt càng sâu càng tốt (không đặt ở `page.tsx` nếu chỉ một nút cần).
- Một component một file, tên file kebab-case, export tên PascalCase. Props khai bằng `type`, không truyền quá 5 props rời: gom thành object.
- Component trình bày không gọi API; lấy dữ liệu ở `page.tsx` hoặc component cấp trên qua hook TanStack Query trong `src/lib/api/*.api.ts`.
- Hook tự viết bắt đầu bằng `use`, đặt ở `src/hooks/`; không trùng tên với API của React (`useSocket` là tên đã có, đừng thêm `useEffect2`…).
- Không `useEffect` để tính dữ liệu suy ra được từ props/state; tính thẳng khi render.
- Luật giao diện riêng (mã màn, dữ liệu, tiền, token) ở [../../frontend/AGENTS.md](../../frontend/AGENTS.md) và [../frontend/conventions.md](../frontend/conventions.md).

## 6. Prisma và migration

- Sửa `schema.prisma` → `npx prisma migrate dev --name <hành-động>` (tên tiếng Anh kebab-case: `add_unique_review_per_user_room`), commit cả `schema.prisma` và thư mục migration mới.
- Không sửa migration đã chạy ở máy khác hoặc production; sai thì thêm migration mới đảo lại.
- Một migration làm một việc; đổi cột có dữ liệu cần thì làm hai bước (thêm cột mới → ghi dữ liệu → bỏ cột cũ ở bản sau).
- Không đổi tên hay xóa bảng/cột trong cùng lần phát hành với code mới dùng nó.
- Seed (`backend/prisma/seed.ts`) chỉ chứa dữ liệu danh mục (tiện ích, quận) và tài khoản demo; không chứa mật khẩu thật.
- `schema.prisma` và migration cần khớp: kiểm `npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url <db tạm>` trước khi tin schema (nợ hiện tại: `ENG-010`).

## 7. Kiểm tra và thi hành

- **Hiện có:** `npm run lint` ở hai app (ESLint 9; backend có `eslint-plugin-prettier` ở chế độ `error`, nên `npm run lint` kiểm luôn định dạng), `npm run build` (tsc/nest build, next build), `npm test` và `npm run test:e2e` ở backend. Chưa có luật máy nào chặn mục 1 (độ dài, số tham số, lồng).
- **Sắp có** (việc ở [../progress/todo/](../progress/todo/README.md)): bật ESLint `max-lines`, `max-lines-per-function`, `max-params`, `max-depth`, `complexity` cho backend (chưa có số); `WEB-003` bật `tsc --noEmit`, `WEB-002` tách route lớn; `ENG-007` dựng CI.
- **Hiện tại:** agent tự đếm trước khi báo xong; reviewer (người hoặc agent review) kiểm mục 1–6 trong mỗi lần review.
- Trước khi báo xong một việc: đã tách theo mục 1–2, đã chạy lệnh kiểm của khu vực, đã cập nhật tiến độ theo [../progress/update-rules.md](../progress/update-rules.md).
