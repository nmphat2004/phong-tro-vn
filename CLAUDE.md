# CLAUDE.md

@AGENTS.md
@docs/conventions/coding-rules.md
@docs/conventions/docs-rules.md

Claude Code không tự nạp `AGENTS.md` con: làm với file trong `backend/` thì đọc `backend/AGENTS.md`, trong `frontend/` thì `frontend/AGENTS.md`, trong `packages/` thì `packages/AGENTS.md`.

Tóm tắt ngắn: mục tiêu là sản phẩm thật sắp có người thuê dùng. Nguồn sự thật là `docs/architecture/decisions.md` + `docs/domains/<module>/domain.md` + `docs/business-rules.md` (không có SRS). Backend NestJS + Prisma, frontend Next.js; tiền lưu `Decimal`, trả ra API dạng chuỗi; giờ UTC hiển thị `Asia/Ho_Chi_Minh`; Prisma là đường CSDL duy nhất. Sửa xong một việc thì cập nhật `docs/progress/` trước khi báo xong.
