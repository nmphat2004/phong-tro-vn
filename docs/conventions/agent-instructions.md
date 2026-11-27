# File luật cho agent theo từng công cụ

Mỗi công cụ AI tự nạp một file riêng khi mở phiên mới. Để mọi công cụ đọc cùng một bộ luật, **nguồn luật chỉ có một chỗ** và các file theo công cụ chỉ nạp lại hoặc trỏ về nguồn.

## 1. Nguồn luật (sửa ở đây)

| File | Nội dung |
|---|---|
| [AGENTS.md](../../AGENTS.md) | Luật chung mọi khu vực, một dòng luật cứng mỗi khu vực, cấu trúc repo, lệnh chung, git, tiến độ, danh sách file bắt buộc đọc mỗi phiên (mục 0) |
| `AGENTS.md` con: [backend](../../backend/AGENTS.md), [frontend](../../frontend/AGENTS.md), [packages](../../packages/AGENTS.md) | Luật, lệnh, bẫy riêng của khu vực; mỗi file ≤ 60 dòng, không chép lại luật chung |
| [coding-rules.md](coding-rules.md) | Giới hạn độ dài file/hàm/component, cách tách, luật TypeScript/NestJS/Prisma/React |
| [naming.md](naming.md) | Quy ước tên thư mục, file, code, CSDL, mã module |
| [git.md](git.md) | Nhánh, commit, pull request |
| [docs-rules.md](docs-rules.md) | Luật viết tài liệu: khối tóm tắt, một nguồn mỗi luật, mã truy vết, độ dài, tên file |
| [../progress/update-rules.md](../progress/update-rules.md) | Nhận việc và cập nhật tiến độ |
| [../pitfalls/](../pitfalls/README.md) | Sổ lỗi hay gặp, có nguồn, tách theo khu vực: `backend.md`, `frontend.md`, `database.md`, `security.md`, `business.md`, `dev-env.md`, `docs.md`; README chỉ tệp cần đọc theo chỗ sửa |
| [../business-rules.md](../business-rules.md) | Quy tắc nghiệp vụ có mã `BR-<MODULE>-NNN`: tiền, cọc, giá, đánh giá, chống trùng, dữ liệu cá nhân |
| [../architecture/decisions.md](../architecture/decisions.md) | Sổ quyết định `ADR-NNN`; đề xuất chờ chốt ở [../progress/pending/](../progress/pending/README.md) |
| [../README.md](../README.md) | Chỉ mục mọi tài liệu (đường dẫn, mục đích, đọc khi nào) |
| [../backend/AGENTS.md](../../backend/AGENTS.md), [../frontend/AGENTS.md](../../frontend/AGENTS.md) | Luật riêng khu vực (chi tiết lệnh, file vượt trần, bẫy) |
| [../agent-start/](../agent-start/) | Tệp khởi động phiên ngắn: `api.md`, `web.md`. Hiện do người viết; script sinh (`tools/gen-agent-start.ts`) là `DOC-004` |

## 2. File mỗi công cụ tự nạp khi mở phiên

| Công cụ | File tự nạp | Cách nạp nguồn |
|---|---|---|
| Google Antigravity | `AGENTS.md` ở gốc và ở mọi thư mục con trên đường tới file đang đọc/sửa, cộng `GEMINI.md` ở gốc | `@file` chỉ là chỉ dẫn, không chép nội dung; `GEMINI.md` dùng cú pháp nạp của Gemini CLI để chép nội dung |
| Claude Code | `CLAUDE.md` (gốc và thư mục con khi làm với file ở đó). Có `CLAUDE.md` thì mặc định không đọc `AGENTS.md` nào | `@AGENTS.md`, `@docs/conventions/coding-rules.md`, `@docs/conventions/docs-rules.md` trong `CLAUDE.md` (nạp nội dung) |
| OpenAI Codex | `AGENTS.md` từ gốc repo xuống tới thư mục đang chạy, tổng ≤ 32 KiB | Nạp trực tiếp; file khác theo danh sách ở mục 0 `AGENTS.md` |
| Cursor | `.cursor/rules/phongtro.mdc` (`alwaysApply: true`); `AGENTS.md` ở gốc và thư mục con | `@file` trong `.mdc` chỉ là chỉ dẫn; `phongtro.mdc` là bản rút gọn và nhắc mở `coding-rules.md`, `update-rules.md` |
| GitHub Copilot (VS Code, CLI, cloud agent) | `.github/copilot-instructions.md`; `AGENTS.md` gốc (VS Code: `chat.useAgentsMdFile`) | Bản rút gọn luật tối thiểu + trỏ về nguồn |
| Gemini CLI | `GEMINI.md` (gốc, thư mục cha, và thư mục con khi công cụ truy cập) | `@AGENTS.md`, `@docs/conventions/coding-rules.md`, `@docs/conventions/docs-rules.md` (nạp nội dung) |
| Kiro | `AGENTS.md` ở gốc và ở mọi chỗ trong cây workspace | Chưa cấu hình `.kiro/` cho repo này; mở tay nếu dùng Kiro |

## 3. `AGENTS.md` con: công cụ nào tự nạp

| Công cụ | Tự nạp `AGENTS.md` con? | Điều kiện |
|---|---|---|
| Kiro | Có | Đặt `AGENTS.md` khắp workspace để có hướng dẫn theo từng cây thư mục |
| OpenAI Codex | Không, khi chạy ở gốc repo | Đi từ gốc dự án xuống tới thư mục đang chạy, tổng tối đa 32 KiB; muốn nạp file con thì `codex --cd backend` |
| Claude Code | Không, vì repo có `CLAUDE.md` gốc | `CLAUDE.md` con chỉ nạp khi làm với file trong thư mục đó; người dùng có thể đặt "Project instructions" = `claude-md-and-agents-md` |
| Cursor | Có | `AGENTS.md` ở gốc và thư mục con; gộp với thư mục cha, file gần hơn được ưu tiên |
| GitHub Copilot | Tùy nơi chạy | VS Code Local harness cần bật cả `chat.useAgentsMdFile` và `chat.useNestedAgentsMdFiles` (tắt mặc định) |
| Gemini CLI | Không, mặc định | `AGENTS.md` chỉ nạp khi thêm vào `context.fileName` trong `settings.json` |
| Google Antigravity | Có | Khi đọc hoặc sửa file, đi ngược cây thư mục tới gốc workspace và nạp `AGENTS.md`, `GEMINI.md` ở từng cấp |

Hệ quả: với Codex, Claude Code, Gemini CLI và Copilot trong VS Code, mục 0 của `AGENTS.md` gốc có bảng "sửa trong thư mục X thì đọc `X/AGENTS.md`", và `AGENTS.md` gốc giữ một dòng luật cứng cho mỗi khu vực để không công cụ nào thiếu luật.

Tra bản chính thức của từng công cụ khi cần chi tiết; bảng trên tóm tắt và có thể cũ sau mỗi bản phát hành.

## 4. Quy tắc giữ đồng bộ

- Đổi luật: sửa file nguồn ở mục 1. Không viết luật mới chỉ vào một file của một công cụ.
- Luật chung đặt ở `AGENTS.md` gốc; luật chỉ của một khu vực đặt ở `AGENTS.md` con của khu vực đó, gốc chỉ giữ một dòng tóm tắt.
- File theo công cụ không chép nội dung dài; chỉ nạp (`@file`) hoặc tóm tắt ngắn kèm đường dẫn nguồn. Ngoại lệ: `.github/copilot-instructions.md` và `.cursor/rules/phongtro.mdc` giữ bản rút gọn; đổi nguồn thì sửa luôn hai chỗ này trong cùng commit.
- Tiết kiệm ngữ cảnh: mọi công cụ theo cùng luật "Đọc có chọn lọc" của `AGENTS.md` gốc mục 2 — grep symbol trước, đọc theo số dòng, không đọc file vượt trần, `node_modules/`, `dist/`, `.next/`.
- Thêm công cụ mới: thêm một dòng vào bảng mục 2, mục 3 và tạo file nạp theo cách của công cụ đó; thêm tài liệu vào chỉ mục [../README.md](../README.md).
- Đây là cơ chế đưa luật vào ngữ cảnh mỗi phiên; agent vẫn có thể bỏ sót. Reviewer kiểm luật trong mỗi lần review; luật đo được (độ dài, lint, khóa nhãn) sẽ được chặn bằng công cụ (`ENG-011`, `WEB-006`, `ENG-012`) và script tài liệu (`DOC-002`).
