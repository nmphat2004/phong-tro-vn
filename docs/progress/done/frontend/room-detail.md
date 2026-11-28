# Đã làm — frontend — room-detail

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Tách `/rooms/[id]` thành component con (DeepSeek Harness)

- Việc: tách `page.tsx` 842 dòng thành ba component trong `_components/`: `room-summary.tsx` (tiêu đề, thông số nhanh, giá/điện/nước/cọc), `room-details.tsx` (quy định, tiện nghi, mô tả), `room-reviews-section.tsx` (điểm trung bình, danh sách đánh giá, form viết đánh giá). Bốn nhánh `{cond ? <X/> : null}` viết lại thành `&&`. Quyền sửa/xoá đánh giá chuyển sang `can(user, REVIEW_MODERATE)` (`WEB-007`). Nút "Xem bản đồ" nay là link `#room-map` thật (trước đây là `<button>` không có tác dụng).
- Mã: `WEB-002`; `SCR-ROOM-03`, `BR-REVIEW-001`, `BR-REVIEW-004`, `BR-MONEY-002`, `PIT-203`
- File: `frontend/src/app/(main)/rooms/[id]/page.tsx`, `frontend/src/app/(main)/rooms/[id]/_components/{room-summary,room-details,room-reviews-section}.tsx`
- Kiểm: `page.tsx` 842 → 516 dòng; `npx tsc --noEmit` exit 0; `npx eslint src/app/(main)/rooms/[id]` 0 error 0 warning; `npm run build` đạt 16 route
- Commit: chưa commit
- Còn lại: `page.tsx` vẫn 516 dòng (sidebar chủ phòng + danh sách tin cùng khu vực chưa tách) — tách tiếp khi sửa màn này lần nữa; chưa mở `npm run dev` kiểm hiển thị
