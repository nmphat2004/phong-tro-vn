# Đã làm — backend — reviews

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->

### Gộp một hàm tính lại điểm trung bình phòng (DeepSeek Harness)

- Việc: tách hàm `recalculateRoomRating(prisma, roomId)` ra `src/reviews/room-rating.ts`, xoá hai bản sao `updateRoomRating` private trong `reviews.service.ts` và `admin.service.ts` (5 chỗ gọi `reviews`, 2 chỗ gọi `admin` nay dùng chung). Công thức chỉ còn một bản: gộp đánh giá `isVerified: true`, ghi `avgRating`/`reviewCount`.
- Mã: `API-003`; `BR-REVIEW-004`, `AC-REVIEW-007`, `PIT-105`, `PIT-602`
- File: `backend/src/reviews/room-rating.ts`, `backend/src/reviews/room-rating.spec.ts`, `backend/src/reviews/reviews.service.ts`, `backend/src/admin/admin.service.ts`
- Kiểm: `npx jest src/reviews src/admin` 27+3 test đạt (5 test cũ của `reviews.service.spec.ts` vẫn đạt sau khi gộp); `npm test` 15 suite / 100 test đạt; `npx eslint src --max-warnings=0` exit 0; `npx tsc --noEmit` exit 0
- Commit: chưa commit
- Còn lại: job đối soát định kỳ phần còn của `API-003` chưa làm (cần hàng đợi hoặc cron, ghi ở todo)
