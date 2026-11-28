# Đã làm — tài liệu — bộ luật, tiến độ, sổ lỗi

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

## Soát đợt M1 của Antigravity, sửa sự thật cũ và mã treo (OpenCode)

- Việc: đối chiếu thay đổi M1 (2 migration mới, `.env.example`, chốt `LC-001…LC-012`) với code; sửa `tech-stack.md` (7 migration, mật khẩu qua `${POSTGRES_PASSWORD}`), `pitfalls/security.md` (PIT-401/402/403 đã sửa), `fraud/domain.md` (nơi cấp `ENG-013…019`), thêm lại `ENG-003` vào todo, sửa 3 tiêu đề mục done về khuôn `<agent>`, số file của `check-docs` và xoá tệp bàn giao đã dùng xong.
- Mã: `DOC-007`, `ENG-003`, `ENG-006`
- File: `docs/tech-stack.md`, `docs/pitfalls/security.md`, `docs/domains/fraud/domain.md`, `docs/progress/todo/{README,backend,docs}.md`, `docs/progress/done/{backend/{infra,db},docs/architecture}.md`, `docs/README.md`, `docs/progress/README.md`
- Kiểm: `node tools/check-docs.ts` (69 file, 0 lỗi); `node tools/gen-agent-start.ts --check` (exit `0`); `npm test` trong `backend/` (6 suite, 24/24 test)
- Commit: chưa commit
- Còn lại: cần chủ dự án xác nhận 12 câu `LC-` thực sự đã được chốt (Antigravity đánh dấu "đã chốt" ở `pending/`)

## Tiếp nhận bàn giao, soát chéo mã và sửa README gốc (DOC-006)

- Việc: soát chéo toàn bộ mã `ADR/BR/FR/AC/SCR/LC/ENG/API/WEB/DOC/PIT`, đối chiếu `rooms/domain.md` với `screen-map.md` và toàn bộ 11 controller với mục 8 `domain.md` (khớp 100%); sửa `README.md` (`## Tài liệu` + `#tài-liệu`, `Node.js >= 20`, thay `Key Endpoints` bằng trỏ sang `docs/domains/<module>/domain.md` mục 8) và cập nhật ghi chú `Node.js` ở `docs/tech-stack.md`. Đính chính mục `DOC-002` bên dưới: `PIT-902` không có định nghĩa, dải sổ lỗi tài liệu là `PIT-701…799` (tương ứng `PIT-707`/`PIT-708`).
- Mã: `DOC-006`; đính chính `DOC-002` (`PIT-902`)
- File: `README.md`, `docs/tech-stack.md`, `docs/progress/done/docs/agent-rules.md`, `docs/progress/todo/docs.md`
- Kiểm: `node tools/check-docs.ts` — `Đạt: 62 file, 0 lỗi`; `node tools/gen-agent-start.ts --check` — im lặng (exit 0)
- Commit: chưa commit
- Còn lại: `docs/progress/handoff.md` giữ nguyên để chủ dự án xác nhận trước khi xóa cùng link ở `docs/README.md:91` và `docs/progress/README.md:17`

## Chỉ mục tài liệu giao diện `docs/frontend/README.md` (DOC-005)

- Việc: viết `docs/frontend/README.md` — chỉ mục tài liệu giao diện: hai file nội dung (`conventions.md`, `screen-map.md`), file đọc kèm, bảng "chỗ nào ghi cái gì" để một luật không nằm hai nơi, trạng thái hiện tại của `frontend/` (chưa next-intl, chưa `loading/error`, chưa typecheck/Playwright, 5 route vượt trần, `src/data/data.ts`, phân quyền theo `role`) và thứ tự làm một màn mới; thêm dòng chỉ mục ở `docs/README.md`; sửa dòng `DOC-005` trong `fraud/domain.md` mục 13 thành "đã tạo".
- Mã: `DOC-005`; dẫn `WEB-001`, `WEB-002`, `WEB-003`, `WEB-004`, `WEB-007`, `WEB-008`, `LC-001`
- File: `docs/frontend/README.md`, `docs/README.md`, `docs/domains/fraud/domain.md`, `docs/progress/todo/docs.md`
- Kiểm: `node tools/check-docs.ts` — 61 file, 0 lỗi
- Commit: chưa commit
- Còn lại: không có

## Script sinh tệp khởi động cho agent (DOC-004)

- Việc: `tools/gen-agent-start.ts` sinh `docs/agent-start/api.md` và `docs/agent-start/web.md` từ `docs/conventions/*`, `backend/AGENTS.md`, `frontend/AGENTS.md` và file todo khu vực; có `--check` chặn lệch và trần 8 KB mỗi tệp.
- Mã: `DOC-004`
- File: `tools/gen-agent-start.ts`, `docs/agent-start/api.md`, `docs/agent-start/web.md`
- Kiểm: `node tools/gen-agent-start.ts` sinh 7.050 và 7.194 byte; `node tools/gen-agent-start.ts --check` không báo lỗi
- Commit: chưa commit
- Còn lại: không có

## Buộc README gốc khớp code và trỏ vào `docs/` (DOC-003)

- Việc: thêm mục "Tài liệu" vào `README.md` nói rõ README là bản mô tả ý tưởng, nguồn luật là `docs/` và là code; sửa cổng `4000` → `8080` (`backend/src/main.ts:27`), SendGrid → Gmail SMTP qua `nodemailer` (`backend/src/auth/mail.service.ts:11`), cổng biến `.env` mẫu cho đúng những biến code thật, Redis/CI/Railway đánh dấu "planned", "Email notifications" hạ xuống "in-app", thêm khối tóm tắt ba nhãn cho file 374 dòng.
- Mã: `DOC-003`; dẫn `PIT-701`, `PIT-702`, `PIT-703`, `PIT-705`
- File: `README.md`
- Kiểm: `Select-String -Path README.md -Pattern '4000|SendGrid|GOOGLE_MAPS|REDIS_URL|GitHub Actions'` không còn câu sai; `node tools/check-docs.ts` — 0 lỗi
- Commit: chưa commit
- Còn lại: mục API Documentation của README liệt kê endpoint theo trí nhớ, chưa rà từng controller

## Script `tools/check-docs.ts` (agent)

- Việc: Viết công cụ Node thuần kiểm tài liệu repo: link tương đối trỏ tới file có thật (bỏ qua khối `check-docs:links-ignored`), file trên 150 dòng có khối tóm tắt ba nhãn, trần dòng `AGENTS.md` gốc/con và `todo`/`pending`/`done`, mã việc định nghĩa hai lần, ngày `dd/mm/yyyy` trong `docs/progress/`. Thay mục 6 của `docs-rules.md` bằng lệnh thật, thêm dòng chỉ mục ở `docs/README.md`, bọc bảng "Chỉ mục" của `done/README.md` bằng dấu bỏ qua link.
- Mã: `DOC-002`; dẫn `ENG-007` (CI), `PIT-902`
- File: `tools/check-docs.ts`, `docs/conventions/docs-rules.md`, `docs/README.md`, `docs/progress/done/README.md`, `docs/progress/todo/docs.md`
- Kiểm: `node tools/check-docs.ts` — 60 file, 1 lỗi (xem "Còn lại"); `--quiet` chỉ in lỗi, exit code 1 khi có lỗi; thử bằng file tạm: bắt được link hỏng, ngày, mã trùng, bỏ qua link trong khối mã và trong dấu `check-docs:links-ignored`
- Commit: chưa commit
- Còn lại: đã xong; khối tóm tắt của `README.md` gốc làm ở `DOC-003`

## Bộ tài liệu đầy đủ cho dự án (agent)

- Việc: Viết toàn bộ bộ tài liệu NEO-style cho dự án: luật gốc và 3 `AGENTS.md` khu vực, 4 tệp trỏ agent (`CLAUDE.md`, `GEMINI.md`, copilot, cursor), `docs/` gồm chỉ mục, kiến trúc (3 file), `business-rules.md`, `tech-stack.md`, 5 quy ước, 11 tài liệu miền, tài liệu giao diện (2 file), 7 tệp sổ lỗi, tiến độ (todo/done/pending), khuôn miền, roadmap 4 đợt 23 tính năng, 2 tệp khởi động ngắn cho agent và script sinh chúng; thêm khung `packages/`.
- Mã: `DOC-001`; mã `ADR-001…016`, `BR-<MODULE>-NNN`, `FR-<MODULE>-NNN`, `SCR-<MODULE>-NN`, `LC-001…012`, `ENG-001…012`, `API-001…009`, `WEB-001…005`, `PIT-NNN` được cấp trong chính bộ tài liệu
- File: `AGENTS.md`, `backend/AGENTS.md`, `frontend/AGENTS.md`, `packages/AGENTS.md`, `packages/README.md`, `docs/README.md`, `docs/architecture/`, `docs/conventions/`, `docs/domains/`, `docs/frontend/`, `docs/pitfalls/`, `docs/progress/`, `docs/proposals/features-roadmap.md`, `docs/agent-start/`, `tools/gen-agent-start.ts`
- Kiểm: `node tools/gen-agent-start.ts` sinh 2 tệp 7.050 và 7.194 byte (dưới 8 KB), `--check` không báo cũ; script kiểm link nội bộ một lần: 24 link "hỏng" còn lại đều là ví dụ cố ý trong `docs/progress/done/README.md` (bảng file chưa tạo) và một link `file:///` của tệp `.agents/` có sẵn; `git status` chỉ thêm file mới, không sửa 8 tệp đang dở của chủ dự án
- Commit: chưa commit
- Còn lại: `ENG-008` (mở gói `packages/` đầu tiên, chờ `LC-002`); các mã `ENG-013…019`, `DOC-005` phát sinh sau này
