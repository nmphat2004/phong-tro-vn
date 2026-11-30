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
| WEB-003 | ~~Chưa có test Playwright, chưa có `tsc --noEmit` riêng~~ — đã có `typecheck` + E2E; job `e2e` trong `.github/workflows/ci.yml` (Postgres 15 service, `prisma migrate deploy`, tự tạo tài khoản chủ trọ, chạy `npm run test:e2e`, lưu report khi hỏng). **Đã sửa 3 lỗi cấu hình CI** (xem [done/frontend/auth.md](../done/frontend/auth.md)): (1) thêm bước **build `packages/*`** trước `npm ci` của web — `file:` **copy** `dist/` lúc cài nên thiếu bước này thì web đọc `dist` cũ và `tsc` báo thiếu kiểu; (2) dùng `tsc` **của backend** cho gói vì gói chưa khai `typescript` — `npx tsc` trong thư mục gói chỉ in "This is not the tsc command you are looking for" và **build im lặng không xảy ra**; (3) `FRONTEND_URL` và `E2E_BASE_URL` **phải trùng** (`PIT-213`) và backend chạy bằng `nohup … & disown` để step sau còn thấy tiến trình. **Đã đóng**. Còn lại: chưa chạy thử trên GitHub thật (máy này không có Actions runner) | — | `.github/workflows/ci.yml` |
| WEB-007 | ~~Rẽ nhánh theo vai trò ở 12 chỗ~~ — đã thay bằng `can()` theo năng lực ở `src/lib/auth/capabilities.ts` ([done/frontend/auth.md](../done/frontend/auth.md)). **Đã có test**: `src/lib/auth/capabilities.test.ts` (17 ca `AC-WEB-001…017`) chạy bằng `npm run test:unit` và **đã nối vào CI**. Kiểm ba vai trò thật: người thuê không thấy lối vào khu quản trị, chủ phòng không xoá tin người khác, admin đủ quyền; và `capabilities` thật **thắng** `role` (một người vừa thuê vừa cho thuê). **Đã đóng** | — | — |
| WEB-009 | ~~Màn người dùng cho tính năng đã có API mà chưa có giao diện~~ — **đã xong toàn bộ**: `SCR-USER-03` (khiếu nại), `SCR-USER-02` (uy tín), bộ lọc trường, hạn mức `/post`, chặn người dùng + lọc giới tính, tải ảnh trực tiếp + xem trước ảnh phiếu sửa chữa, phân trang `/admin/complaints`, màn duyệt hỏi đáp `/admin/qa`, tab Xác minh (`ENG-039`), trang 403, lọc thời gian đi làm (`ENG-032`), huy hiệu giá trong danh sách (`ENG-026`), nút chọn so sánh (`ENG-034`), **màn `/prices/[district]`** (`SCR-ANALYTICS-04`). Còn lại (việc nhỏ, không chặn dùng): bảng so sánh chưa đánh dấu ô tốt nhất; ảnh phiếu sửa chữa chưa có lightbox | Khi có người dùng thật | [screen-map.md](../../frontend/screen-map.md) |

## 2. Đang làm

Không có dòng nào có `(đang làm: …)`.

## 3. Ghi chú

- Số dòng và kích thước file đo bằng `(Get-Content -LiteralPath <file>).Count` tại thời điểm viết; đo lại trước khi tách. Dùng `-LiteralPath` vì đường dẫn có `[id]` bị PowerShell hiểu là wildcard.
- `WEB-006` gộp hai việc (tiền và ngày) vì cả hai là "một hàm định dạng duy nhất": làm cùng lúc để không phải sửa hai vòng. Đã xong phần web; phần đổi `price: number` → `string` trong `src/types/index.ts` đã xong cùng `ENG-004`.
- Lấy số lớn nhất đang có bằng `Select-String -Path docs\progress\*\*.md -Pattern 'WEB-\d+'`: file này cấp `WEB-001…008`.
- Việc thêm nhãn `// SCR:<MODULE>-NN` vào đầu file màn theo bảng ở [screen-map.md](../../frontend/screen-map.md) là điều kiện của `WEB-001` bước 1, không cấp mã riêng.
