# Đã làm — frontend — ui-kit

Mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->

### Thêm `loading.tsx`, `error.tsx`, `not-found.tsx` dùng chung ở `src/app` (Antigravity)

- Việc: tạo màn tải (`loading.tsx` dùng `Skeleton`), màn lỗi (`error.tsx` với nút `reset()` và link về `/`) và màn 404 (`not-found.tsx`), gom nhãn tiếng Việt vào `src/lib/messages/common.ts`, gắn `// SCR:COMMON-04` và cập nhật `screen-map.md`.
- Mã: `WEB-004`; `SCR-COMMON-04`, `PIT-210`
- File: `frontend/src/app/loading.tsx`, `frontend/src/app/error.tsx`, `frontend/src/app/not-found.tsx`, `frontend/src/lib/messages/common.ts`
- Kiểm: `npx eslint` 4 file mới đạt; `npm run build` trong `frontend/` đạt (exit 0)
- Commit: chưa commit
- Còn lại: chưa mở trình duyệt kiểm trực tiếp trên `npm run dev`
