# Cần làm — frontend

> **Tóm tắt:** Nợ kỹ thuật đã xác minh của `frontend/` (Next.js 16 App Router, React 19, Tailwind 4): nhãn tiếng Việt viết cứng, năm route quá 500 dòng, chưa có test tự động, chưa có màn lỗi/đang tải dùng chung, tài liệu và code lệch nhau về bản đồ.
> **Đọc khi:** Mở phiên sửa `frontend/`.
> **Không cần đọc nếu:** Chỉ sửa `backend/` hay tài liệu.

Luật ghi dòng và đóng việc: [update-rules.md](../update-rules.md). Luật khu vực: [frontend/AGENTS.md](../../../frontend/AGENTS.md); quy ước giao diện: [conventions.md](../../frontend/conventions.md).

## 1. Mã đang dùng

| Mã | Việc | Điều kiện | Liên quan |
|---|---|---|---|
| WEB-001 | Chưa có next-intl; chữ tiếng Việt viết cứng rải trong component. Bước 1: tách mọi chuỗi hiển thị của một màn ra `src/lib/messages/<module>.ts` khi sửa màn đó (đã làm cho `/dashboard`: `src/lib/messages/dashboard.ts`). Bước 2: **đã đóng/hoãn theo `LC-005`** (chỉ tách ra `src/lib/messages/`, chưa cài `next-intl`) | Bước 1 ngay, mỗi lần chạm một màn | `components/layouts/header.tsx`, `components/room/room-card.tsx`; `PIT-201` |
| WEB-002 | ~~Tách route quá lớn~~ — đã tách `rooms/[id]` (842→516) và `post/page.tsx` (1.081→516) ([done/frontend/room-detail.md](../done/frontend/room-detail.md), [done/frontend/post.md](../done/frontend/post.md)). Còn lại: `chat/page.tsx` 565 dòng, `post/[id]` 895 dòng, `header.tsx` 526 dòng chưa tách | **Trước mọi thay đổi trên các route đó** | `PIT-203`; trần ở [coding-rules.md](../../conventions/coding-rules.md) mục 1 |
| WEB-003 | ~~Chưa có test Playwright, chưa có `tsc --noEmit` riêng~~ — đã có `typecheck` + 3 luồng E2E, 6 test đạt ([done/frontend/auth.md](../done/frontend/auth.md)). Còn lại: 3 test cần backend + tài khoản mẫu; **thêm bước `npm run test:e2e` vào CI** | Sau khi có backend chạy trong CI | `frontend/e2e/`, `playwright.config.ts` |
| WEB-007 | ~~Rẽ nhánh theo vai trò ở 12 chỗ~~ — đã thay bằng `can()` theo năng lực ở `src/lib/auth/capabilities.ts` ([done/frontend/auth.md](../done/frontend/auth.md)). Còn lại: kiểm bằng ba tài khoản thật trên `npm run dev` | Sau khi có tài khoản mẫu | `app/(main)/layout.tsx`, `app/(admin)/layout.tsx`, `components/layouts/header.tsx` |

## 2. Đang làm

Không có dòng nào có `(đang làm: …)`.

## 3. Ghi chú

- Số dòng và kích thước file đo bằng `(Get-Content -LiteralPath <file>).Count` tại thời điểm viết; đo lại trước khi tách. Dùng `-LiteralPath` vì đường dẫn có `[id]` bị PowerShell hiểu là wildcard.
- `WEB-006` gộp hai việc (tiền và ngày) vì cả hai là "một hàm định dạng duy nhất": làm cùng lúc để không phải sửa hai vòng. Đã xong phần web; phần đổi `price: number` → `string` trong `src/types/index.ts` đã xong cùng `ENG-004`.
- Lấy số lớn nhất đang có bằng `Select-String -Path docs\progress\*\*.md -Pattern 'WEB-\d+'`: file này cấp `WEB-001…008`.
- Việc thêm nhãn `// SCR:<MODULE>-NN` vào đầu file màn theo bảng ở [screen-map.md](../../frontend/screen-map.md) là điều kiện của `WEB-001` bước 1, không cấp mã riêng.
