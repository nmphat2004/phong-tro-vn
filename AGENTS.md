# AGENTS.md — luật chung cho mọi agent lập trình

**Phòng Trọ VN** là nền tảng tìm, đăng và đánh giá phòng trọ cho người thuê Việt Nam. Backend NestJS 11 + Prisma + PostgreSQL 15 trong `backend/`; web Next.js 16 App Router + React 19 + Tailwind 4 + shadcn trong `frontend/`; gói dùng chung sau này ở `packages/`. Mục tiêu là **sản phẩm thật sắp có người thuê dùng**, không phải bản demo.

Stack đã chốt ở [README.md](README.md) và [docs/tech-stack.md](docs/tech-stack.md). Dự án **không có SRS**: nguồn sự thật về nghiệp vụ là [docs/architecture/decisions.md](docs/architecture/decisions.md) + `docs/domains/<module>/domain.md` + [docs/business-rules.md](docs/business-rules.md). Khi tài liệu nói khác code, tài liệu ghi nợ kỹ thuật; khi hai tài liệu nói khác nhau, `decisions.md` thắng.

File này giữ luật chung mọi khu vực. Luật, lệnh và bẫy riêng của từng khu vực nằm ở `AGENTS.md` con cạnh code (mục 0, bảng dưới).

## 0. Bắt buộc mỗi khi mở phiên chat mới

Áp dụng cho mọi agent (Claude Code, Codex, Cursor, Copilot, Gemini CLI, Google Antigravity, Kiro…). Trước khi trả lời yêu cầu đầu tiên có sửa code hoặc tài liệu:

- **Đường nhanh:** đọc tệp khởi động ngắn của khu vực sắp sửa: `backend/` → [docs/agent-start/api.md](docs/agent-start/api.md); `frontend/`, `packages/` → [docs/agent-start/web.md](docs/agent-start/web.md). Cộng [docs/progress/todo/README.md](docs/progress/todo/README.md) và file todo của khu vực (việc agent khác đang làm).
- Chỉ mở file đầy đủ ở danh sách dưới khi việc chạm đúng chủ đề đó: sửa luật hay tài liệu luật, cần số liệu đầy đủ, việc có tiền/cọc/giá/duyệt (`business-rules.md`), hoặc khu vực chưa có tệp khởi động. Phiên chưa đọc tệp khởi động thì đọc đủ danh sách:

1. File này (`AGENTS.md`).
2. [docs/conventions/coding-rules.md](docs/conventions/coding-rules.md) — giới hạn độ dài file/hàm, cách tách, luật TypeScript/NestJS/Prisma/React.
3. [docs/progress/update-rules.md](docs/progress/update-rules.md) — luật nhận việc và cập nhật tiến độ.
4. [docs/progress/todo/README.md](docs/progress/todo/README.md) và file todo của khu vực sẽ làm — việc đang ưu tiên, việc agent khác đang làm (không làm trùng).
5. `AGENTS.md` con của thư mục sắp sửa (bảng dưới) và tài liệu khu vực: giao diện → [docs/frontend/conventions.md](docs/frontend/conventions.md); một module backend → `docs/domains/<module>/domain.md`.
6. [docs/pitfalls/](docs/pitfalls/README.md) — sổ lỗi hay gặp; chỉ mở tệp của khu vực sắp sửa theo bảng "Sửa ở đâu thì đọc tệp nào": `backend/` → `backend.md`, `database.md`; `frontend/`, `packages/` → `frontend.md`; migration, Prisma → `database.md`, `security.md`; `.env`, Docker, lệnh git → `dev-env.md`; `docs/` → `docs.md`; phụ thuộc, quy trình review → `docs.md` và mục 2 file này.
7. [docs/business-rules.md](docs/business-rules.md) — quy tắc nghiệp vụ có mã (tiền, cọc, giá, đánh giá, chống trùng, dữ liệu cá nhân); đọc khi code hay review luồng có giá, cọc, đăng tin, duyệt, đánh giá, cùng [docs/pitfalls/business.md](docs/pitfalls/business.md).
8. Khi sửa tài liệu: [docs/conventions/docs-rules.md](docs/conventions/docs-rules.md) — khối tóm tắt, một nguồn mỗi luật, chỉ mục [docs/README.md](docs/README.md).

Sửa `AGENTS.md` gốc hoặc `AGENTS.md` khu vực thì chạy lại `node tools/gen-agent-start.ts` để hai tệp khởi động khớp; `AGENTS.md` không còn khớp `docs/agent-start/` là lỗi (xem `tools/gen-agent-start.ts --check`).

| Sửa trong thư mục | Thì đọc |
|---|---|
| `backend/` | [backend/AGENTS.md](backend/AGENTS.md) |
| `frontend/` | [frontend/AGENTS.md](frontend/AGENTS.md) |
| `packages/` | [packages/AGENTS.md](packages/AGENTS.md) |
| `docs/` | [docs/conventions/docs-rules.md](docs/conventions/docs-rules.md) |
| `docker-compose.yml`, `.github/`, `.cursor/` | Không có luật riêng; đọc mục 2, 4 và [docs/pitfalls/dev-env.md](docs/pitfalls/dev-env.md) |

Claude Code, Gemini CLI, Codex (chạy ở gốc), Copilot trong VS Code không tự nạp `AGENTS.md` con: agent các công cụ này phải tự mở file theo bảng trên. Nguồn tra cứu ở [docs/conventions/agent-instructions.md](docs/conventions/agent-instructions.md).

Nếu không đọc được một file trong danh sách, nói rõ với người dùng trước khi làm.

## 1. Cấu trúc repo

Không có microservice, không có tenant, không có bus sự kiện. Một backend NestJS modular, một web Next.js, `packages/` chia sẻ dần ([ADR-001](docs/architecture/decisions.md)).

| Đường dẫn | Nội dung | Luật riêng |
|---|---|---|
| `backend/` | NestJS 11, Prisma 5 (`backend/prisma/schema.prisma`, `migrations/`, `seed.ts`), 11 module: `auth`, `users`, `rooms`, `reviews`, `chat`, `notifications`, `upload`, `fraud`, `analytics`, `recommendation`, `admin`; Socket.io chat trong `chat/chat.gateway.ts` | [backend/AGENTS.md](backend/AGENTS.md) |
| `frontend/` | Next.js 16 App Router (`src/app`), React 19, Tailwind 4, shadcn ở `src/components/ui`; dữ liệu qua `src/lib/api/*.api.ts` + TanStack Query; state Zustand ở `src/stores/` | [frontend/AGENTS.md](frontend/AGENTS.md) |
| `packages/` | Gói dùng chung TypeScript (kiểu DTO, hằng số) — hiện chưa có mã, kế hoạch ở [packages/README.md](packages/README.md) | [packages/AGENTS.md](packages/AGENTS.md) |
| `tools/` | Script Node một lần: `gen-agent-start.ts` sinh `docs/agent-start/{web,api}.md` (có `--check` cho CI) | Không có luật riêng; đọc [docs/pitfalls/docs.md](docs/pitfalls/docs.md) |
| `docker-compose.yml` | PostgreSQL 15 local | Mục 2, 4; [docs/pitfalls/dev-env.md](docs/pitfalls/dev-env.md) |
| `docs/` | Kiến trúc, quy ước, miền, sổ lỗi, tiến độ — xem [docs/README.md](docs/README.md) (chỉ mục) | [docs/conventions/docs-rules.md](docs/conventions/docs-rules.md) |

## 2. Luật cứng

Luật chung mọi khu vực:
<!-- start:hard-rules -->

- **Giới hạn độ lớn và cách tách code** theo [docs/conventions/coding-rules.md](docs/conventions/coding-rules.md): file ≤ 500 dòng (test ≤ 800), hàm ≤ 60, component React ≤ 200, ≤ 5 tham số, lồng ≤ 4, dòng ≤ 100 ký tự (trần 120); gom code lặp lần thứ ba thành hàm/component chung. Không thêm code vào file đã vượt trần; lần tới sửa thì tách trước.
- **Gắn mã truy vết.** `// REQ: <mã>` ở hàm nghiệp vụ và đầu file màn; tên test chứa mã `AC-<MODULE>-NNN` hoặc mã `BR-<MODULE>-NNN`. Mã mới chỉ lấy theo dải đã đánh ở [docs/architecture/decisions.md](docs/architecture/decisions.md) và `docs/domains/`; không tự bịa mã trùng.
- **Nguồn sự thật là tài liệu, không phải SRS:** quyết định kiến trúc ở [docs/architecture/decisions.md](docs/architecture/decisions.md) (`ADR-NNN`), nghiệp vụ ở `docs/domains/<module>/domain.md`, quy tắc có mã ở [docs/business-rules.md](docs/business-rules.md). Code theo đề xuất còn "chờ chốt" trong [docs/progress/pending/](docs/progress/pending/README.md) thì ghi mã `ADR-NNN` trong comment.
- **Tiền không dùng số thực.** Lưu bằng Prisma `Decimal` (giá, điện, nước, cọc); trả ra API dạng chuỗi thập phân kèm đơn vị VND, không bọc `Number()` rồi tính. Đọc [docs/business-rules.md](docs/business-rules.md) nhóm `MONEY`.
- **Thời gian lưu UTC**, hiển thị theo `Asia/Ho_Chi_Minh`; không lưu giờ địa phương.
- **Phụ thuộc:** hỏi người dùng trước khi thêm gói mới; ghim phiên bản chính xác (không `^`, không `latest`); thêm hoặc đổi gói, image, công cụ thì cập nhật [docs/tech-stack.md](docs/tech-stack.md).
- **Không commit** `.env`, `.env.local`, khóa, token, mật khẩu; không đọc hay in `backend/.env`, `backend/.env.supabase`, `frontend/.env.local`.
- **Đọc có chọn lọc:** file nguồn > 200 dòng thì dùng `grep`/`Select-String` tìm symbol rồi chỉ đọc đoạn cần theo số dòng; không đọc nguyên file nguồn lớn (ví dụ `backend/src/rooms/rooms.ward-names.ts` 857 dòng dữ liệu tra cứu). Không đọc `node_modules/`, `dist/`, `.next/`, lockfile, `tsconfig.tsbuildinfo`.
- **Sổ lỗi:** review thay đổi backend, frontend hay dữ liệu thì kiểm theo tệp tương ứng trong [docs/pitfalls/](docs/pitfalls/README.md); luồng có giá, cọc, duyệt thì kiểm thêm [docs/business-rules.md](docs/business-rules.md). Sửa lỗi hoặc review bắt được lỗi kiểu mới thì thêm một dòng vào đúng mục, có nguồn; lỗi đã có dòng thì tăng "Gặp lại", từ 2 lần thì đưa lên test hoặc luật máy theo bước "Bài học" của [update-rules.md](docs/progress/update-rules.md) mục 4.
<!-- end:hard-rules -->

Luật cứng theo khu vực (chi tiết ở `AGENTS.md` con):

- **Backend (`backend/`):** Prisma là đường CSDL duy nhất, không ghép chuỗi SQL; DTO kiểm bằng `class-validator` ở biên controller; controller chỉ ánh xạ HTTP ↔ DTO ↔ service, không nghiệp vụ, service không import controller; giờ UTC, tiền `Decimal`. Phân quyền hiện dùng `Role` enum + `JwtGuard`/`LandlordGuard`/`AdminGuard`; `LC-001` đã chốt ([ADR-011](docs/architecture/decisions.md)) chuyển sang **năng lực** (`ENG-009` / `WEB-007`), cấm thêm nhánh rẽ theo vai trò mới.
- **Frontend (`frontend/`):** không nghiệp vụ ở frontend (không tự tính giá, cọc, tổng chi phí); tiền hiển thị qua `formatCurrency`, ngày qua `src/lib/time-format.ts`; dữ liệu chỉ qua `src/lib/api/*.api.ts` + TanStack Query, không gọi `fetch` thẳng trong component; màu/cỡ/khoảng cách chỉ qua lớp Tailwind + token shadcn; `// SCR:<MODULE>-NN` và `// REQ:` đầu file màn; agent giao diện không sửa backend.
- **Gói dùng chung (`packages/`):** chỉ chứa kiểu, hằng số, hàm thuần không phụ thuộc React hay Nest; không import từ `backend/src` hay `frontend/src`.

## 3. Lệnh chung

Máy Windows PowerShell 5.1: nối lệnh bằng `;`, không `&&`. Hai app dùng `npm` riêng, mỗi app một `package-lock.json` ([ADR-006](docs/architecture/decisions.md)). Chạy trong thư mục của app:

```powershell
# backend/ (NestJS)
npm run start:dev      # chạy dev có watch, cổng từ PORT trong .env (mặc định 8080)
npm run build          # nest build -> dist/
npm run lint           # eslint --fix
npm test               # jest unit (*.spec.ts trong src/)
npm run test:e2e       # jest --config test/jest-e2e.json

# frontend/ (Next.js)
npm run dev            # next dev, cổng 3000
npm run build          # next build
npm run lint           # eslint
```

Đã có: `node tools/check-docs.ts` kiểm tài liệu (link, khối tóm tắt, trần dòng, mã trùng, ngày), `node tools/gen-agent-start.ts --check` kiểm tệp khởi động agent, và GitHub Actions CI ở `.github/workflows/ci.yml` (`ENG-007`). Chưa có trong repo (việc đã ghi todo, xem [docs/progress/todo/](docs/progress/todo/README.md)): formatter chạy tự động, typecheck riêng cho web, lint chặn độ dài file/hàm, test web tự động. Không báo "đã kiểm" bằng lệnh chưa tồn tại.

Trước khi báo xong một việc: chạy lệnh kiểm của khu vực đang sửa (`npm run lint`, `npm run build`, và `npm test`/`npm run test:e2e` khi backend có test liên quan). Với web chưa có test tự động, phải mở trang đã sửa trên `npm run dev` và nói rõ đã xem màn nào.

## 4. Git

- Làm trên nhánh tính năng tách từ `main`; khuôn nhánh, commit, pull request ở [docs/conventions/git.md](docs/conventions/git.md).
- Nhiều agent có thể dùng chung working tree: không `stash`, `reset`, `clean`, `add -A`; stage theo tên file. Không đổi nhánh khi working tree còn thay đổi chưa commit của người khác.
- Không force push, không bỏ hook, không commit file sinh tạm (`node_modules/`, `dist/`, `.next/`, `coverage/`, `*.tsbuildinfo`).
- Commit theo khuôn `<loại>(<khu vực>/<module>): <mã việc nếu có> <tóm tắt>` (≤ 72 ký tự), thân có `Vì sao:`, `Làm gì:`, `Kiểm:`, `Mã:`.
- Commit bằng `git commit -F` với file tạm UTF-8 khi thân commit có tiếng Việt; không pipe tiếng Việt qua PowerShell.

## 5. Cập nhật tiến độ (bắt buộc với mọi agent)

Áp dụng cho mọi agent và người. Đủ chi tiết và mẫu ở [docs/progress/update-rules.md](docs/progress/update-rules.md). Chưa cập nhật tiến độ thì chưa được báo xong, chưa được commit.

Tiến độ chia theo khu vực: `docs/progress/todo/` (cần làm, mỗi khu vực một file), `docs/progress/done/` (đã làm, mỗi module hoặc màn một file), `docs/progress/pending/` (chờ người dùng chốt). Không ghi ngày tháng vào tên file, tiêu đề mục hay dấu "đang làm".

- **Bắt đầu việc:** ghi `(đang làm: <agent>)` vào dòng của việc trong file todo của khu vực ([docs/progress/todo/README.md](docs/progress/todo/README.md) có danh sách file và tiền tố mã `ENG-NNN`, `WEB-NNN`, `DOC-NNN`), hoặc thêm dòng mới có mã. Dòng đã có agent khác đang làm thì hỏi người dùng.
- **Xong việc** (trước khi báo xong, trước khi commit):
  1. Thêm một mục ở đầu file `docs/progress/done/<khu vực>/<module>.md` (bảng đặt tên ở [docs/progress/done/README.md](docs/progress/done/README.md)): việc, mã việc và mã SCR/FR/AC/BR, file chính, lệnh kiểm và kết quả, commit, phần còn lại.
  2. Xóa dòng đã xong trong file todo của khu vực; thêm việc phát sinh, việc dở, lỗi chưa sửa (có mã mới).
  3. Câu hỏi cần người dùng quyết thêm vào file đúng loại trong [docs/progress/pending/](docs/progress/pending/README.md); không tự quyết.
  4. Màn web: cập nhật dòng của màn trong [docs/frontend/screen-map.md](docs/frontend/screen-map.md).
- Thay đổi trong `docs/progress/` nằm cùng commit với code của việc đó. Lệnh kiểm còn lỗi thì không ghi done.
