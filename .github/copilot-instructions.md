# Luật cho GitHub Copilot — Phòng Trọ VN

Bản rút gọn của [AGENTS.md](../AGENTS.md). Nguồn đầy đủ là `AGENTS.md` gốc và `AGENTS.md` con; file này chỉ nhắc luật tối thiểu. Copilot trong VS Code cần bật `chat.useAgentsMdFile` và `chat.useNestedAgentsMdFiles` mới tự nạp `AGENTS.md`.

## Luật tối thiểu

- Sản phẩm thật, sắp có người thuê dùng. Dự án không có SRS: nguồn sự thật là `docs/architecture/decisions.md`, `docs/domains/<module>/domain.md`, `docs/business-rules.md`.
- Đọc trước khi sửa: `AGENTS.md` gốc mục 0; `backend/AGENTS.md` hoặc `frontend/AGENTS.md` theo thư mục; file todo của khu vực ở `docs/progress/todo/`.
- Giới hạn code ([docs/conventions/coding-rules.md](../docs/conventions/coding-rules.md)): file ≤ 500 dòng (test ≤ 800), hàm ≤ 60, component React ≤ 200, ≤ 5 tham số, lồng ≤ 4, dòng ≤ 100 ký tự. Không thêm code vào file đã vượt trần (`backend/src/rooms/rooms.service.ts` 1.883 dòng).
- Backend: Prisma là đường CSDL duy nhất, không ghép chuỗi SQL; DTO kiểm bằng `class-validator`; controller không nghiệp vụ; tiền là `Decimal`, trả ra API dạng chuỗi; giờ UTC.
- Frontend: không nghiệp vụ ở web; dữ liệu qua `src/lib/api/*.api.ts` + TanStack Query; tiền qua `formatCurrency`; không chữ tiếng Việt viết cứng trong component mới.
- Không đọc, không in, không commit `.env`, `.env.local`. Hỏi người dùng trước khi thêm gói mới; cập nhật `docs/tech-stack.md`.
- Sửa xong một việc: cập nhật `docs/progress/todo/` và `docs/progress/done/` theo [docs/progress/update-rules.md](../docs/progress/update-rules.md), rồi mới báo xong.
- Lệnh kiểm hiện có: `backend/` → `npm run build`, `npm run lint`, `npm test`, `npm run test:e2e`; `frontend/` → `npm run build`, `npm run lint`. Chưa có CI, chưa có test web: không báo "đã kiểm" bằng lệnh không tồn tại.
