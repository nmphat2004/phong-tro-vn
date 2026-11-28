# Tài liệu giao diện web

> **Tóm tắt:** Chỉ mục tài liệu cho `frontend/`: hai file nội dung (quy ước giao diện, bản đồ màn) cộng luật khu vực và sổ lỗi; nói thứ tự đọc và chỗ nào ghi cái gì để một luật không nằm hai nơi.
> **Đọc khi:** Bắt đầu làm một màn mới, sửa route hoặc component, hoặc cần biết một quy ước giao diện nằm ở file nào.
> **Không cần đọc nếu:** Chỉ sửa `backend/` hay tài liệu kiến trúc.

Giao diện là `frontend/` (Next.js 16 App Router, React 19, Tailwind 4, shadcn/ui, TanStack Query, Zustand). Luật cứng của khu vực ở [frontend/AGENTS.md](../../frontend/AGENTS.md); file này là **chỉ mục**, không chép lại luật.

## 1. File trong thư mục này

| File | Nội dung | Đọc khi | Trạng thái |
|---|---|---|---|
| [conventions.md](conventions.md) | Quy ước giao diện: stack và thư mục, token màu, tiền `formatMoney`, ngày `Asia/Ho_Chi_Minh`, bốn trạng thái màn, điều hướng và quyền, chữ và nội dung, tiếp cận, lệnh kiểm | Viết hay sửa một màn, component dùng chung | có |
| [screen-map.md](screen-map.md) | Bản đồ màn `SCR-<MODULE>-NN` ↔ route ↔ module backend; cột "Trạng thái" cho biết file đã có nhãn `// SCR:` chưa | Thêm màn, đổi route, cần biết màn X gọi API nào | có |

## 2. Đọc kèm (không nằm trong thư mục này)

| File | Vì sao đọc |
|---|---|
| [frontend/AGENTS.md](../../frontend/AGENTS.md) | Luật cứng: không chữ viết cứng, không màu/cỡ viết cứng, dữ liệu chỉ qua `src/lib/api/`, danh sách file đang vượt trần |
| [../conventions/coding-rules.md](../conventions/coding-rules.md) | Trần độ dài file (500 dòng) và component (200 dòng), luật TypeScript |
| [../pitfalls/frontend.md](../pitfalls/frontend.md) | Lỗi đã gặp thật ở Next và TanStack (`PIT-201…212`) |
| [../progress/todo/frontend.md](../progress/todo/frontend.md) | Việc còn làm của web, nơi cấp số `WEB-` |
| [../business-rules.md](../business-rules.md) | Mã `BR-…` khi màn chạm tiền, đánh giá, duyệt, dữ liệu cá nhân |

## 3. Chỗ nào ghi cái gì (một nguồn mỗi luật)

| Muốn biết | Ghi ở |
|---|---|
| Một màn có mã gì, gọi API nào | [screen-map.md](screen-map.md) |
| Màu, cỡ chữ, khoảng cách dùng lớp nào | [conventions.md](conventions.md) mục 2 |
| Định dạng tiền và ngày | [conventions.md](conventions.md) mục 3–4 |
| Đang tải / rỗng / lỗi / không có quyền hiển thị ra sao | [conventions.md](conventions.md) mục 5 |
| Cấm gì trong `frontend/src` | [frontend/AGENTS.md](../../frontend/AGENTS.md) |
| Việc còn nợ của web | [../progress/todo/frontend.md](../progress/todo/frontend.md) |
| Lỗi đã gặp và cách tránh | [../pitfalls/frontend.md](../pitfalls/frontend.md) |

## 4. Trạng thái hiện tại (đối chiếu code, không phải đề xuất)

- Theo `LC-005` đã chốt, chưa cài `next-intl` và chưa thêm `[locale]`: tách chuỗi tiếng Việt khỏi component ra `src/lib/messages/<module>.ts` khi sửa màn (`WEB-001`).
- Chưa có `loading.tsx`/`error.tsx`/`not-found.tsx` ở route nào (`WEB-004`).
- Chưa có `tsc --noEmit` riêng và chưa có Playwright (`WEB-003`); kiểm hiện tại là `npm run lint` + `npm run build` + mở trang trên `npm run dev`.
- Năm route vượt trần 500 dòng (`WEB-002`): `post/page.tsx`, `post/[id]/page.tsx`, `rooms/[id]/page.tsx`, `rooms/page.tsx`, `chat/page.tsx`.
- Danh mục tĩnh (quận/phường, khoảng giá, loại phòng) còn ở `src/data/data.ts`; đích là `src/lib/catalog/` (`WEB-008`).
- Phân quyền hiện còn theo `user.role`; `LC-001` đã chốt ([ADR-011](../architecture/decisions.md)) chuyển sang năng lực (`WEB-007`, `ENG-009`).

Số dòng trong bảng trên đo lại trước khi tách; đừng chép số cũ vào báo cáo.

## 5. Một màn mới: thứ tự làm

1. Có mã `SCR-<MODULE>-NN` trong [screen-map.md](screen-map.md) (chưa có thì thêm dòng trước, không tự đặt mã ngoài quy ước module).
2. Đọc [conventions.md](conventions.md) mục 2–7; dùng component trong `src/components/ui/` thay vì dựng lại.
3. Dữ liệu qua `src/lib/api/<module>.api.ts` + TanStack Query; không `fetch` trong component, không tự tính tiền/nghiệp vụ (`BR-MONEY-001`).
4. Thêm ba trạng thái màn và trạng thái không có quyền.
5. Thêm nhãn `// SCR:<MODULE>-NN` ở đầu file màn, cập nhật cột "Trạng thái" trong [screen-map.md](screen-map.md).
6. Kiểm: `cd frontend; npm run lint; npm run build`, mở route trên `npm run dev` cả khi đã và chưa đăng nhập; xong thì ghi việc vào [../progress/](../progress/README.md).
