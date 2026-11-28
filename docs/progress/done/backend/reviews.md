# Đã làm — backend — reviews

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->

### E2E API cho đánh giá và báo cáo tin (DeepSeek Harness)

- Việc: `ENG-003`. Hai luồng nghiệp vụ chính chưa từng chạy qua HTTP thật. Đã thêm `test/reviews-reports.e2e-spec.ts` (10 ca) và `test/fraud-review-block.e2e-spec.ts` (1 ca). Viết test **phát hiện ba luật thật chưa ai ghi thành test**: (1) phải **nhắn tin cho chủ phòng trước** mới đánh giá được (`BR-REVIEW-002`, trả 403 kèm thông điệp hướng dẫn); (2) `avgRating`/`reviewCount` **chỉ tính đánh giá đã duyệt** (`isVerified: true`), nên đánh giá vừa tạo không làm điểm phòng đổi; (3) máy chấm gian lận **chặn thật**: tài khoản mới (30) + đánh giá trong giờ đầu (25) + toàn 5 sao (15) + bình luận ngắn (10) = 80 → 400. Vì vậy suite đánh giá nâng ngưỡng bằng `FRAUD_REJECT_SCORE`/`FRAUD_FLAG_SCORE` (`ENG-017`) để kiểm riêng phần đánh giá, và có suite riêng giữ ngưỡng mặc định để kiểm việc chặn.
- Mã: `ENG-003`, `ENG-017`; `AC-REVIEW-001`, `AC-REVIEW-002`, `AC-REPORT-001`, `AC-FRAUD-015`, `BR-REVIEW-001`, `BR-REVIEW-002`, `BR-REVIEW-004`, `BR-REVIEW-005`, `BR-ROOM-009`, `BR-FRAUD-001`
- File: `backend/test/reviews-reports.e2e-spec.ts`, `backend/test/fraud-review-block.e2e-spec.ts`, `backend/src/fraud/fraud.config.ts` (dải ngưỡng mở tới 101 để tắt được máy chấm trong test)
- Kiểm: `npm run test:e2e` **29/29 đạt** (6 suite); `npm test` 26 suite / **190 test** đạt; `npx tsc --noEmit` + `npx eslint src --max-warnings=0` sạch
- Commit: chưa commit
- Còn lại: chưa có E2E cho luồng upload ảnh, thông báo, và thống kê admin.


### Gộp một hàm tính lại điểm trung bình phòng (DeepSeek Harness)

- Việc: tách hàm `recalculateRoomRating(prisma, roomId)` ra `src/reviews/room-rating.ts`, xoá hai bản sao `updateRoomRating` private trong `reviews.service.ts` và `admin.service.ts` (5 chỗ gọi `reviews`, 2 chỗ gọi `admin` nay dùng chung). Công thức chỉ còn một bản: gộp đánh giá `isVerified: true`, ghi `avgRating`/`reviewCount`.
- Mã: `API-003`; `BR-REVIEW-004`, `AC-REVIEW-007`, `PIT-105`, `PIT-602`
- File: `backend/src/reviews/room-rating.ts`, `backend/src/reviews/room-rating.spec.ts`, `backend/src/reviews/reviews.service.ts`, `backend/src/admin/admin.service.ts`
- Kiểm: `npx jest src/reviews src/admin` 27+3 test đạt (5 test cũ của `reviews.service.spec.ts` vẫn đạt sau khi gộp); `npm test` 15 suite / 100 test đạt; `npx eslint src --max-warnings=0` exit 0; `npx tsc --noEmit` exit 0
- Commit: chưa commit
- Còn lại: job đối soát định kỳ phần còn của `API-003` chưa làm (cần hàng đợi hoặc cron, ghi ở todo)
