# Bàn giao — phần việc còn lại của bộ tài liệu

> **Tóm tắt:** Tệp bàn giao cho AI/người tiếp nhận: luật bắt buộc của repo, danh sách file không được chạm, lệnh kiểm phải xanh, các việc còn lại (soát mã chéo, hai chỗ nghi ngờ ở `README.md` gốc, cập nhật tiến độ) và bảng "sự thật đã xác minh" để không sửa lại cái đã đúng.
> **Đọc khi:** Nhận bàn giao bộ tài liệu của repo này, hoặc mở phiên mới và cần biết chính xác còn gì phải làm.
> **Không cần đọc nếu:** Đang làm một việc hẹp đã có mã trong [todo/](todo/README.md) và đã nắm luật ở `AGENTS.md` gốc.

Luật tiến độ ở [update-rules.md](update-rules.md); luật tài liệu ở [../conventions/docs-rules.md](../conventions/docs-rules.md). Tệp này là **bàn giao một lần**, không phải nguồn luật: sau khi việc xong thì ghi vào [done/](done/README.md) và xoá tệp.

## 0. Bối cảnh

- Repo: `D:\vscode\phong-tro-vn` trên Windows (PowerShell 5.1). Trả lời bằng **tiếng Việt có dấu**.
- Sản phẩm thật: nền tảng cho thuê trọ Việt Nam; `backend/` NestJS 11 + Prisma, `frontend/` Next.js 16 + React 19. Hai app, không microservice.
- Nguồn sự thật là **code** cộng `docs/architecture/decisions.md` (`ADR-001…016`). Không có SRS; tài liệu viết tay, không sinh từ đặc tả.

## 1. Luật bắt buộc

1. **Không commit, không `git add`, không đổi nhánh, không `stash`/`reset`/`clean`/`checkout`.** Working tree có thay đổi chưa commit của chủ dự án.
2. **Không sửa** 9 đường dẫn đang dở: `backend/prisma/schema.prisma`, `backend/src/chat/chat.controller.ts`, `backend/src/chat/chat.gateway.ts`, `backend/src/chat/chat.service.ts`, `backend/src/rooms/dto/room.dto.ts`, `backend/src/rooms/rooms.service.ts`, `frontend/next-env.d.ts`, `frontend/src/lib/axios.ts`, `backend/prisma/migrations/20260911000000_add_unique_review_per_user_room/`. Riêng `README.md` gốc thì **được** sửa (việc `DOC-003`).
3. **Không đọc, không in** `backend/.env`, `backend/.env.supabase`, `frontend/.env.local`. Chỉ đọc tên biến từ code.
4. Ghi tệp tiếng Việt bằng tool `write`/`edit`; không `Set-Content`/`Out-File`/`echo >`.
5. Số hiệu chỉ cấp một nơi: `ENG-`/`API-` ở [todo/backend.md](todo/backend.md); `WEB-` ở [todo/frontend.md](todo/frontend.md); `DOC-` ở [todo/docs.md](todo/docs.md); `LC-` ở [pending/tech.md](pending/tech.md) và [pending/product.md](pending/product.md); `ADR-` ở [../architecture/decisions.md](../architecture/decisions.md); `BR-` ở [../business-rules.md](../business-rules.md); `SCR-` ở [../frontend/screen-map.md](../frontend/screen-map.md). Tài liệu khác chỉ dẫn mã; chưa có mã thì ghi "chưa có số".
6. Trần dòng: file `.md` ≤ 500; `AGENTS.md` gốc ≤ 300; `AGENTS.md` con ≤ 60; `todo/` và `pending/` ≤ 300; `done/` ≤ 400. File `.md` > 150 dòng phải có ba nhãn `> **Tóm tắt:**`, `> **Đọc khi:**`, `> **Không cần đọc nếu:**` ngay sau `# …`.
7. Không ghi ngày tháng vào `docs/progress/` hay tên tệp.
8. Chỉ mô tả đúng code hiện có; tính năng chưa có phải ghi "chưa có" hoặc "(đề xuất)" kèm mã việc.

## 2. Bộ tài liệu đã có (không viết lại)

`AGENTS.md` gốc, `backend/AGENTS.md`, `frontend/AGENTS.md`, `packages/AGENTS.md`, `packages/README.md`, `CLAUDE.md`, `GEMINI.md`, `.cursor/`, `.github/copilot-instructions.md`; `docs/README.md` (chỉ mục); `docs/architecture/` (system-overview, data-model, decisions); `docs/business-rules.md`; `docs/tech-stack.md`; `docs/conventions/` (5 tệp); `docs/domains/` (11 module × 16 mục); `docs/frontend/` (README, conventions, screen-map); `docs/pitfalls/` (8 tệp, `PIT-101…708`); `docs/progress/`; `docs/templates/domain-template.md`; `docs/proposals/features-roadmap.md`; `docs/agent-start/{web,api}.md`; `tools/gen-agent-start.ts`; `tools/check-docs.ts`.

## 3. Lệnh kiểm (phải xanh trước khi báo xong)

```powershell
cd D:\vscode\phong-tro-vn
node tools/check-docs.ts                 # hiện tại: "Đạt: 61 file, 0 lỗi", exit 0
node tools/gen-agent-start.ts --check    # phải im lặng
node tools/gen-agent-start.ts            # chỉ khi sửa backend/AGENTS.md hoặc frontend/AGENTS.md
```

`check-docs.ts` kiểm: link tương đối trỏ tệp có thật (bỏ vùng `<!-- check-docs:links-ignored -->`), khối tóm tắt cho tệp > 150 dòng, trần dòng, mã việc định nghĩa hai lần, ngày `dd/mm/yyyy` trong `docs/progress/`.

## 4. Việc còn lại

### 4.1 Soát chéo lần cuối

1. Lập hai tập cho mỗi họ mã `ADR-`, `BR-`, `FR-`, `AC-`, `SCR-`, `LC-`, `ENG-`, `API-`, `WEB-`, `DOC-`, `PIT-`: "định nghĩa" (mã ở ô đầu tiên của dòng bảng markdown, hoặc tiêu đề `## LC-00N —`) và "được dẫn". Báo mã được dẫn mà không có định nghĩa; bỏ qua khuôn mẫu như `ENG-NNN`, `AC-<MODULE>-NNN`.
2. `docs/domains/rooms/domain.md` mục 0 (`man_hinh:`) và mục 11 phải khớp `docs/frontend/screen-map.md` mục 1: `SCR-ROOM-01` = `/`, `02` = `/rooms`, `03` = `/rooms/[id]`, `04` = `/post`, `05` = `/post/[id]`, `06` = `/dashboard`.
3. Mục 8 (API) của từng `docs/domains/*/domain.md` đối chiếu `@Controller('...')` và `@Get/@Post/@Put/@Patch/@Delete` trong `backend/src/<module>/*.controller.ts`; chỉ báo lệch rõ.
4. Đọc lại đoạn vừa sửa bằng tool `read` để chắc dấu tiếng Việt còn nguyên (PowerShell 5.1 in sai dấu qua pipe — lỗi hiển thị, không phải tệp hỏng).

### 4.2 `README.md` gốc — hai chỗ còn nghi ngờ

- Prerequisites ghi `Node.js >= 18`, trong khi Next 16 và Nest 11 cần Node ≥ 20. Kiểm `engines` trong `frontend/node_modules/next/package.json` và hai `package.json`; sửa thành `>= 20` nếu đúng, kèm nguồn.
- Mục `API Documentation` liệt kê endpoint theo trí nhớ. Rà lại từng controller rồi sửa, **hoặc** thay bằng một câu trỏ sang `docs/domains/<module>/domain.md` mục 8 (mỗi module đã có bảng endpoint khớp code) — cách hai rẻ và bền hơn.
- Kiểm anchor ToC `- [Tài liệu](#-tài-liệu)`: tiêu đề `## 📚 Tài liệu` sinh slug `#-tài-liệu`. Không chắc thì đổi tiêu đề thành `## Tài liệu` và anchor `#tài-liệu`.

### 4.3 Hai chỗ cố ý để nguyên

- `docs/proposals/features-roadmap.md` dùng mã `BR-*` **dự kiến** chưa cấp chính thức. Nếu muốn rõ hơn, thêm một dòng đầu tệp: mã `BR` trong tệp này là dự kiến, chỉ cấp chính thức khi tính năng được làm. Không cấp mã thật cho tính năng chưa làm.
- `docs/pitfalls/docs.md` PIT-701 còn câu "chưa kiểm Next.js tải tile `mt1.google.com` có hợp điều khoản Google hay không" — đúng là chưa xác minh, giữ nguyên.

### 4.4 Cập nhật tiến độ (bắt buộc trước khi báo xong)

1. Thêm mục mới ở **đầu** tệp `docs/progress/done/<khu vực>/<module>.md` (tên theo bảng ở [done/README.md](done/README.md)); mẫu 8 dòng ở [update-rules.md](update-rules.md) mục 6.
2. Xoá dòng đã xong ở `docs/progress/todo/<khu vực>.md`.
3. Câu cần chủ dự án quyết thì thêm vào `docs/progress/pending/{tech,product}.md`, không tự quyết.

## 5. Sự thật đã xác minh — kiểm code trước khi đổi

| Chỗ | Sự thật |
|---|---|
| Cổng backend | `backend/src/main.ts:27` → `process.env.PORT ?? 8080` |
| Bản đồ | Leaflet + ô `mt1.google.com`; geocode Nominatim; tiện ích quanh Overpass; không có Google Maps SDK |
| Redis | Không dùng: `backend/src` không import redis, `docker-compose.yml` chỉ có `postgres` |
| Mail | `nodemailer` `service: 'gmail'`, biến `MAIL_USER`/`MAIL_PASS`, chỉ gửi mã đặt lại mật khẩu |
| CI/CD | `.github/` chỉ có `copilot-instructions.md`; không có workflow, không có cấu hình Railway |
| Next/React | `next` 16.1.6, `react` 19.2.3 |
| Thanh toán | VNPay/MoMo chưa có, đã ghi "(future)" |
| `packages/` | Mới có khung, chưa có mã, chưa có workspace (`ENG-008`, chờ `LC-002`) |
| Công cụ | `check-docs.ts` và `gen-agent-start.ts` đã có; CI và lint chặn độ dài chưa có (`ENG-007`) |
| Nợ gian lận | `ENG-013` thiếu `AdminGuard`; `ENG-014` `BR-FRAUD-006` sai chiều; `ENG-015` nuốt lỗi chấm; `ENG-016` không lưu điểm; `ENG-017` trọng số viết cứng; `ENG-018` nhận xét sai trần; `ENG-019` kiểu `any` |
| `LC-001…012` | 001 năng lực thay vai trò; 002 npm hay pnpm workspace; 003 nhà cung cấp bản đồ; 004 hàng đợi/đếm; 005 next-intl; 006 kiểu tiền; 007 xác minh "đã thuê"; 008 phí chủ phòng; 009 giới hạn số tin; 010 thời hạn lưu dữ liệu; 011 ẩn mềm/giữ chứng từ; 012 trách nhiệm tư vấn giá |

## 6. Báo cáo cuối

1. Kết quả ba lệnh ở mục 3 (dán nguyên dòng tổng kết).
2. Bảng: tệp / dòng / trước → sau / căn cứ (`file:dòng` trong code).
3. Việc đã ghi vào `docs/progress/` (done, todo, pending).
4. Chỗ không sửa vì cần chủ dự án quyết, kèm lý do.
5. Xác nhận: không commit, không `git add`, không chạm 9 đường dẫn ở mục 1.2, dấu tiếng Việt còn nguyên.
