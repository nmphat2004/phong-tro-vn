# Đã làm — backend — fraud

Mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->

### Trọng số từng luật đọc được từ biến môi trường (`ENG-017`)

- Việc: ngưỡng quyết định (`FRAUD_FLAG_SCORE`, `FRAUD_REJECT_SCORE`) đã chỉnh được, nhưng **trọng số từng luật thì vẫn là hằng số**. Khi một luật gây báo oan hàng loạt (ví dụ điện thoại mới xoá EXIF làm `exifMissing` đúng cho phần lớn ảnh thật), cách duy nhất để bớt đau là **hạ trọng số của đúng luật đó** — trước đây phải build lại và deploy.
- Làm gì (`fraud/fraud.config.ts`):
  - `listingWeight(rule)` / `reviewWeight(rule)`: đọc `FRAUD_W_<TÊN_LUẬT>` (tên suy ra từ tên luật: camelCase → `UPPER_SNAKE`), mặc định là hằng số trong `LISTING_WEIGHTS`/`REVIEW_WEIGHTS`.
  - Giá trị sai hoặc ngoài dải `0…100` thì **dùng mặc định**, không ném lỗi — cấu hình hỏng không được làm sập việc chấm gian lận. Đặt **`0` là hợp lệ**: tắt hẳn một luật trong lúc điều tra báo oan.
  - Thay 17 chỗ dùng hằng số trong `fake-listing.service.ts` và `fake-review.service.ts`.
- **Vì sao giữ hằng số làm mặc định:** giá trị trong `LISTING_WEIGHTS`/`REVIEW_WEIGHTS` là kết quả cân nhắc của `BR-FRAUD-009`. Biến môi trường chỉ để **chỉnh tạm** khi vận hành, không phải nơi khai trọng số chính thức.
- Mã: `ENG-017`, `BR-FRAUD-009`; `AC-FRAUD-050…054`
- File: `backend/src/fraud/{fraud.config.ts,fraud.config.spec.ts,fake-listing.service.ts,fake-review.service.ts}`
- Kiểm: `npx tsc --noEmit` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **745 test** đạt; `npx nest build` đạt
- Commit: `feat(fraud): trọng số từng luật đọc được từ biến môi trường`
- Lỗi tự gây: lần đầu tôi `write` đè `fraud.config.spec.ts` và **mất 88 dòng test cũ**. Phát hiện qua `git diff --stat` (`41 insertions, 88 deletions`), khôi phục bằng `git checkout` rồi **thêm** phần mới vào cuối thay vì thay cả file.

### Đọc ngưỡng gian lận từ biến môi trường (DeepSeek Harness)

- Việc: `ENG-017`. Thêm `fraudThresholds()` đọc `FRAUD_REJECT_SCORE` (mặc định 80) và `FRAUD_FLAG_SCORE` (mặc định 60) từ biến môi trường, đọc lại mỗi lần gọi nên đổi biến có hiệu lực ngay không cần deploy. Giá trị sai hoặc ngoài dải thì **dùng mặc định, không ném** (cấu hình hỏng không được làm sập việc chấm); `flag` bị kẹp ≤ `reject` để không có vùng chồng lấn. `scoreToAction`/`clampScore` dùng hàm này thay hằng số.
- Mã: `ENG-017`; `BR-FRAUD-001`, `BR-FRAUD-009`
- File: `backend/src/fraud/fraud.config.ts`, `backend/src/fraud/fraud.config.spec.ts`
- Kiểm: `npx jest src/fraud` 28/28 đạt (thêm 4 ca ngưỡng env: mặc định, đổi được, giá trị hỏng về mặc định, `flag ≤ reject`); `npm test` 25 suite / **182 test** đạt; `npx eslint src --max-warnings=0` exit 0
- Commit: chưa commit
- Còn lại: trọng số từng luật vẫn là hằng số trong code — chỉ ngưỡng quyết định (flag/reject) chỉnh được từ env; đổi trọng số phải deploy lại.

### Lưu kết quả chấm gian lận, admin không chấm lại (DeepSeek Harness)

- Việc: `ENG-016`. Trước đây mỗi lần admin mở danh sách tin/đánh giá, hệ thống chấm lại **toàn bộ** — trang 10 dòng = 60+ truy vấn cho một lần F5. Nay có bảng `fraud_scores` (`roomId` **hoặc** `reviewId`, `score`, `action`, `details` JSONB, `reasons`, `createdAt`) và service `FraudScoreService`: chấm xong thì lưu; `latestForRooms`/`latestForReviews` đọc bản mới nhất của cả trang bằng **một** truy vấn `distinct`. Nút "chấm lại" của admin cũng ghi vào bảng. `rooms.write.ts` lưu điểm ngay sau khi tạo/sửa tin.
- Mã: `ENG-016`; `AC-FRAUD-011…014`, `BR-FRAUD-001`, `PIT-602`
- File: `backend/prisma/schema.prisma`, migration `20261128000009_add_fraud_scores`, `backend/src/fraud/{fraud-score.service.ts,fraud-score.service.spec.ts,fraud.module.ts}`, `backend/src/admin/admin.service.ts`, `backend/src/rooms/rooms.write.ts`, `backend/test/fraud-scores.e2e-spec.ts`
- Kiểm: `npx prisma migrate deploy` áp đạt (16 migration); `npx jest src/fraud/fraud-score` 6/6 đạt; `npm test` 25 suite / **178 test** đạt; `npx eslint src --max-warnings=0` exit 0; `npm run test:e2e` **18/18 đạt**
- Commit: chưa commit
- Còn lại: bảng chưa có job dọn dòng cũ (mỗi lần sửa tin sinh một dòng); chưa có job đối soát định kỳ (`API-003`) dùng bảng này để phát hiện tin lệch điểm.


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
