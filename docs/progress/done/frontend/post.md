# Đã làm — frontend — post

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Tách `/post` thành component con (DeepSeek Harness)

- Việc: tách `page.tsx` 1.081 dòng thành bốn tệp trong `_components/`: `room-form-schema.ts` (schema `zod`, `toMoneyString`, kiểu `UploadedImage`), `sortable-image-item.tsx` (ô ảnh kéo-thả), `step-images.tsx` (bước 3: tải và sắp xếp ảnh, tự quản `DndContext`), `step-basics.tsx` (bước 1: thông tin cơ bản, dán link Google Maps, toạ độ), `step-preview.tsx` (bước 4: xem trước + gợi ý giá AI). Hai `Intl.NumberFormat('vi-VN')` trong khối gợi ý giá thay bằng `formatMoney`.
- Mã: `WEB-002`; `SCR-ROOM-04`, `BR-ROOM-001`, `BR-ROOM-002`, `BR-PRICE-007`, `BR-MONEY-002`, `PIT-203`, `PIT-206`
- File: `frontend/src/app/(main)/post/page.tsx`, `frontend/src/app/(main)/post/_components/{room-form-schema,sortable-image-item,step-images,step-basics,step-preview}.tsx`
- Kiểm: `page.tsx` 1.081 → 516 dòng; `npx tsc --noEmit` exit 0; `npx eslint` hai thư mục 0 error 0 warning; `npm run build` đạt 16 route
- Commit: chưa commit
- Còn lại: bước 2 (mô tả + tiện nghi) vẫn nằm trong `page.tsx`; chưa mở `npm run dev` bấm thử luồng đăng tin
