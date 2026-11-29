# Cần làm — frontend

> **Tóm tắt:** Nợ kỹ thuật đã xác minh của `frontend/` (Next.js 16 App Router, React 19, Tailwind 4): nhãn tiếng Việt viết cứng, năm route quá 500 dòng, chưa có test tự động, chưa có màn lỗi/đang tải dùng chung, tài liệu và code lệch nhau về bản đồ.
> **Đọc khi:** Mở phiên sửa `frontend/`.
> **Không cần đọc nếu:** Chỉ sửa `backend/` hay tài liệu.

Luật ghi dòng và đóng việc: [update-rules.md](../update-rules.md). Luật khu vực: [frontend/AGENTS.md](../../../frontend/AGENTS.md); quy ước giao diện: [conventions.md](../../frontend/conventions.md).

## 1. Mã đang dùng

| Mã | Việc | Điều kiện | Liên quan |
|---|---|---|---|
| WEB-001 | Chưa có next-intl; chữ tiếng Việt viết cứng rải trong component. Bước 1: tách mọi chuỗi hiển thị của một màn ra `src/lib/messages/<module>.ts` — **đã xong hết**: `/dashboard`, header+ngăn kéo menu, `room-card`, `(auth)`, `(admin)`, `chat`, `components/profiles/*`, các khối thuê/chi phí/khiếu nại/uy tín/hạn mức. `hooks/useSocket.ts` **không có chuỗi tiếng Việt nào** (ghi chú cũ trong dòng này nói thiếu là sai) — nó chỉ có 3 `console.*` tiếng Anh, đã bỏ 2 dòng debug và đổi `console.error` khi gửi tin lỗi thành `toast.error` để người dùng biết tin không gửi được. Bước 2: **đã đóng/hoãn theo `LC-005`** (chỉ tách ra `src/lib/messages/`, chưa cài `next-intl`) | — | `PIT-201` |
| WEB-002 | ~~Tách route quá lớn~~ — **đã đóng hẳn**: đợt 1 tách `rooms/[id]`, `chat`, `header.tsx`; đợt 2 tách nốt `/post` (517 → 395 dòng) và `/post/[id]` (748 → 395) thành `_components/`. Không còn file frontend nào vượt trần 500 dòng ([done/frontend/post.md](../done/frontend/post.md)) | — | — |
| WEB-003 | ~~Chưa có test Playwright, chưa có `tsc --noEmit` riêng~~ — đã có `typecheck` + E2E; đã thêm job `e2e` vào `.github/workflows/ci.yml` (Postgres 15 service, `prisma migrate deploy`, tự tạo tài khoản chủ trọ, chạy `npm run test:e2e`, lưu report khi hỏng). Còn lại: chưa chạy thử trên GitHub thật | Lần push tới có Actions | `.github/workflows/ci.yml` |
| WEB-007 | ~~Rẽ nhánh theo vai trò ở 12 chỗ~~ — đã thay bằng `can()` theo năng lực ở `src/lib/auth/capabilities.ts` ([done/frontend/auth.md](../done/frontend/auth.md)). Còn lại: kiểm bằng ba tài khoản thật trên `npm run dev` | Sau khi có tài khoản mẫu | `app/(main)/layout.tsx`, `app/(admin)/layout.tsx`, `components/layouts/header.tsx` |
| WEB-009 | ~~Màn người dùng cho tính năng đã có API mà chưa có giao diện~~ — **đã xong**: `SCR-USER-03` (khiếu nại trong `/profile`), `SCR-USER-02` (uy tín trên `/rooms/[id]`), bộ lọc trường (`/rooms?nearSchoolId=`), hạn mức `/post`, nút chặn người dùng + lọc giới tính (`/roommates`), **tải ảnh trực tiếp** trong biên bản nhận phòng và phiếu sửa chữa, **phân trang** `/admin/complaints`, **màn duyệt hỏi đáp** `/admin/qa` (`SCR-ADMIN-07` — trước đó không có route liệt kê nên câu hỏi nằm `PENDING` vĩnh viễn). Còn lại: (1) phiếu sửa chữa chưa **xem trước** ảnh đã đính kèm (chỉ hiện số lượng); (2) `/prices/[district]` (`SCR-ANALYTICS-04`) chưa có màn; (3) thông báo cho người hỏi khi câu được duyệt (việc backend `ENG-037`) | Khi có người dùng thật | [screen-map.md](../../frontend/screen-map.md) |

## 2. Đang làm

Không có dòng nào có `(đang làm: …)`.

## 3. Ghi chú

- Số dòng và kích thước file đo bằng `(Get-Content -LiteralPath <file>).Count` tại thời điểm viết; đo lại trước khi tách. Dùng `-LiteralPath` vì đường dẫn có `[id]` bị PowerShell hiểu là wildcard.
- `WEB-006` gộp hai việc (tiền và ngày) vì cả hai là "một hàm định dạng duy nhất": làm cùng lúc để không phải sửa hai vòng. Đã xong phần web; phần đổi `price: number` → `string` trong `src/types/index.ts` đã xong cùng `ENG-004`.
- Lấy số lớn nhất đang có bằng `Select-String -Path docs\progress\*\*.md -Pattern 'WEB-\d+'`: file này cấp `WEB-001…008`.
- Việc thêm nhãn `// SCR:<MODULE>-NN` vào đầu file màn theo bảng ở [screen-map.md](../../frontend/screen-map.md) là điều kiện của `WEB-001` bước 1, không cấp mã riêng.
