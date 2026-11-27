# Đã làm — backend — fraud

Mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->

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
- Còn lại: `AC-FRAUD-009` (tích hợp `rooms.service.ts`, chờ `ENG-001`)
