# Đã làm — backend — fraud

Mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->

### Gom trọng số và ngưỡng chấm gian lận một chỗ (DeepSeek Harness)

- Việc: tạo `src/fraud/fraud.config.ts` chứa `FRAUD_THRESHOLDS` (60 gắn cờ / 80 ẩn / trần 100), `LISTING_WEIGHTS` (16 trọng số tin đăng), `REVIEW_WEIGHTS` (13 trọng số đánh giá) cùng `scoreToAction()`/`clampScore()`. Hai service thay toàn bộ số cứng bằng hằng có tên; ngưỡng và cách quy ra hành động chỉ còn một chỗ.
- Mã: `ENG-017`; `BR-FRAUD-001`, `BR-FRAUD-009`, `AC-FRAUD-010`
- File: `backend/src/fraud/fraud.config.ts`, `backend/src/fraud/fraud.config.spec.ts`, `backend/src/fraud/fake-listing.service.ts`, `backend/src/fraud/fake-review.service.ts`
- Kiểm: `npx jest src/fraud` 18/18 đạt (12 test cũ của hai service vẫn đạt, chứng minh hành vi không đổi); `npm test` 18 suite / 123 test đạt; `npx eslint src --max-warnings=0` exit 0
- Commit: chưa commit
- Còn lại: ngưỡng 60/80 vẫn là hằng số trong code, chưa đọc từ biến môi trường (cần khi muốn chỉnh không cần deploy)


### Sửa nhận xét trần luật và bỏ `any` trong `fraud/` (Antigravity)

- Việc: sửa nhận xét trần Rule 3 (`0–35`) và Rule 6 (`0–60`) trong `FakeListingService` dẫn `docs/business-rules.md` mục 5 (`ENG-018`); bỏ `as any`/`room: any` bằng `RoomStatus` và `Pick<Room, ...>` của Prisma, mở rộng kiểu `comment` nullable trong `FakeReviewService` (`ENG-019`).
- Mã: `ENG-018`, `ENG-019`
- File: `backend/src/fraud/fake-listing.service.ts`, `backend/src/fraud/fake-review.service.ts`
- Kiểm: `npm test` (24/24 test đạt); `npx eslint src/fraud/*.ts` đạt; `npm run build` đạt
- Commit: chưa commit

### Thêm `AdminGuard`, sửa `BR-FRAUD-006` và viết unit test bộ luật gian lận (Antigravity)

- Việc: thêm `AdminGuard` vào `FraudController` (`ENG-013`), đảo Rule 5 trong `FakeReviewService` thành rỗng 15 / ngắn 10 và cập nhật `BR-FRAUD-006` (`ENG-014`), viết unit test `fraud.controller.spec.ts`, `fake-review.service.spec.ts`, `fake-listing.service.spec.ts` (`ENG-003`).
- Mã: `ENG-013`, `ENG-014`, `ENG-003`; `BR-FRAUD-001…008`, `AC-FRAUD-001…008`, `AC-FRAUD-010`
- File: `backend/src/fraud/fraud.controller.ts`, `backend/src/fraud/fake-review.service.ts`, `backend/src/fraud/*.spec.ts`, `docs/business-rules.md`
- Kiểm: `npm test` (12 test của 3 suite `fraud` đạt); `npx eslint` các file đã sửa đạt; `npm run build` đạt
- Commit: chưa commit
- Còn lại: `AC-FRAUD-009` (tích hợp `rooms.write.ts`, nay đã tách xong ở `ENG-001`)
