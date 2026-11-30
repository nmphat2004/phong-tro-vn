# Đã làm — backend — reviews (hỏi đáp dưới đánh giá)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Sửa link thông báo hỏi đáp và thêm lọc hàng duyệt (`ENG-037`)

- Việc 1 — **link thông báo trỏ sai chỗ**: `notifyQaAuthor` đặt `link: /rooms?review=<id>`, nhưng route `/rooms` **không đọc** `?review=`. Người dùng bấm thông báo "câu hỏi của bạn đã được đăng" thì ra danh sách tin, **không thấy câu của mình đâu** — tưởng thông báo sai hoặc câu đã bị xoá.
  - Nay link là `/rooms/<roomId>#review-<reviewId>`: đúng tin, nhảy tới đúng đánh giá. Cần thêm `select: { review: { select: { roomId } } }` vào `update()` vì trước đó không lấy `roomId`.
  - Câu trả lời trước đây truyền `reviewId: null` nên chỉ về `/profile`; nay lấy `question.review.roomId` để trỏ đúng chỗ.
- Việc 2 — **lọc hàng duyệt theo tin/quận**: admin thường xử lý theo **một tin cụ thể** (nhiều báo cáo về cùng một chủ phòng) hoặc theo khu vực, chứ không duyệt rải rác toàn hệ thống.
  - `GET /reviews/queue?roomId=…&district=…`. Điều kiện đặt trong `where.review.room` để lọc ở **tầng CSDL** — lọc trong bộ nhớ thì số dòng mỗi trang sai (cùng lý do đã gặp ở hàng khiếu nại).
  - Màn `/admin/qa` có ô nhập quận bên cạnh các nút trạng thái.
- Mã: `ENG-037`, `BR-ADMIN-007`; `AC-QA-045/046`, `AC-QA-026/027/028`
- File: `backend/src/reviews/{review-qa.ts,review-qa.admin.ts,review-qa.controller.ts,review-qa.notify.spec.ts,review-qa.admin.spec.ts,review-qa.spec.ts}`, `frontend/src/{app/(admin)/admin/qa/page.tsx,lib/api/review.api.ts,lib/messages/qa-moderation.ts}`
- Kiểm: `npx tsc --noEmit` đạt (hai app); `npx eslint src --max-warnings=0` đạt; `npm test` **765 test** đạt; `npx nest build` đạt; `npm run lint` web 0 lỗi; `npm run build` web đạt
- Commit: `fix(reviews): link thông báo hỏi đáp trỏ đúng tin, thêm lọc hàng duyệt`
- Còn lại: chưa có lọc theo khoảng ngày; chưa có nút "duyệt tất cả" cho hàng đã lọc

### Báo người viết khi câu hỏi/đáp được duyệt (`ENG-037`)

- Việc: `moderateQuestion`/`moderateAnswer` chỉ đổi `status`. Người hỏi không biết câu mình đã hiện công khai hay bị từ chối — họ tưởng bị bỏ qua, hoặc tưởng đã hiện mà thực ra không. Đúng lỗi đã sửa cho khiếu nại (`DISPUTE_RESOLVED`).
  - Thêm `NotificationType.QA_APPROVED` / `QA_REJECTED` (migration `20261129000021`). Không dùng lại loại có sẵn: người dùng cần tắt/bật riêng, và nghĩa khác hẳn.
  - Hai câu khác nhau: duyệt → "đã hiện công khai dưới đánh giá"; từ chối → "không được đăng vì vi phạm quy định nội dung". Nói **vì sao**, không chỉ nói "không được duyệt".
  - Kèm đoạn trích 60 ký tự để người dùng nhớ mình đã viết gì (họ có thể đã viết nhiều câu).
  - Lỗi gửi thông báo bị nuốt **có chủ đích**: đổi trạng thái là việc chính và đã lưu xong; nếu trả `500` thì admin tưởng chưa duyệt và bấm lại — tệ hơn một thông báo bị mất.
- Mã: `ENG-037`, `BR-ADMIN-007`, `BR-REVIEW-013`; `AC-QA-040…044`
- File: `backend/src/reviews/{review-qa.ts,review-qa.notify.spec.ts,review-qa.spec.ts}`, `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261129000021_add_qa_moderation_notifications/migration.sql`
- Kiểm: `npx tsc --noEmit` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **710 test** đạt; `npm run test:e2e` **118/118** đạt; `npx nest build` đạt; `npx prisma migrate status` = 40 migration, up to date
- Commit: `feat(reviews): báo người viết khi câu hỏi/đáp được duyệt`
- Còn lại: chưa có lọc theo tin/quận trong hàng duyệt; link thông báo trỏ `/rooms?review=…` chứ chưa nhảy tới đúng đánh giá

### Hàng duyệt hỏi đáp: sửa lỗ hổng "câu hỏi nằm PENDING vĩnh viễn"

- Việc: `askQuestion`/`answerQuestion` lưu `PENDING`; `GET /reviews/:id/questions` chỉ trả `APPROVED`; API duyệt (`PUT /questions/:id/moderate`) có — nhưng **không có route nào để admin tìm ra câu đang chờ**. Hệ quả: mọi câu hỏi nằm `PENDING` mãi mãi, người hỏi không bao giờ thấy câu trả lời hiện lên, người trả lời tưởng mình bị bỏ qua. Đây là **lỗ hổng chức năng làm tính năng không dùng được**, không phải thiếu màn phụ.
  - `reviews/review-qa.admin.ts` `listQaForAdmin()`: gộp câu hỏi + câu trả lời thành một hàng duyệt, sắp theo thời gian (admin duyệt theo thứ tự nội dung đến, không theo bảng nào nó nằm trong — `BR-ADMIN-007`: duyệt chung hàng với đánh giá).
  - Mỗi dòng kèm **ngữ cảnh** để admin quyết mà không phải mở thêm trang: đánh giá gốc, tên tin, và câu hỏi mà câu trả lời đang trả lời.
  - Phân trang sau khi gộp: hai bảng không `skip` chung một truy vấn được, nên lấy `page × size` dòng mỗi bảng rồi cắt. Đúng và đơn giản hơn một câu SQL UNION ở cỡ dữ liệu này.
  - Route đặt trong controller có prefix `reviews` → `/reviews/queue`. Bản đầu tôi đặt ở controller không prefix nên thành `/queue` trần — sai nhóm tài nguyên và khó đoán; log khởi động cho thấy ngay (`Mapped {/queue, GET}`) và E2E bắt được `404`.
- Mã: `BR-ADMIN-007`, `BR-REVIEW-013`; `AC-QA-020…025`, `AC-QA-030…034`; `SCR-ADMIN-07`
- File: `backend/src/reviews/{review-qa.admin.ts,review-qa.admin.spec.ts,review-qa.controller.ts}`, `backend/test/review-qa-moderation.e2e-spec.ts`, `frontend/src/app/(admin)/admin/qa/page.tsx`, `frontend/src/lib/api/review.api.ts`, `frontend/src/lib/messages/qa-moderation.ts`, `frontend/src/app/(admin)/layout.tsx`
- Kiểm: `npx tsc --noEmit` đạt (hai app); `npx eslint src --max-warnings=0` đạt; `npm run lint` 0 lỗi; `npm test` **700 test** đạt; `npm run test:e2e` backend **118/118**, web **17/17** đạt; build hai app đạt. E2E đi trọn luồng thật: hỏi → không hiện công khai → admin thấy trong hàng duyệt → duyệt → hiện; và câu trả lời cũng phải duyệt mới hiện. Đã mở `/admin/qa` trên `npm run dev` bằng tài khoản admin: trang hiện tiêu đề, bộ lọc "Chờ duyệt", không lỗi tải.
- Commit: `feat(reviews): hàng duyệt hỏi đáp cho admin`
- Còn lại: chưa có thông báo cho người hỏi khi câu hỏi được duyệt; chưa có lọc theo tin/quận.

### Hỏi đáp cũng qua máy chấm gian lận (`BR-REVIEW-013`)

- Việc: `BR-REVIEW-013` mới làm phần **kiểm duyệt** (lưu `PENDING`, chờ admin duyệt). Thiếu phần **qua `fraud`** — nội dung rác vẫn vào hàng duyệt như nội dung thật, và admin phải bấm từ chối từng cái.
  - `fraud/qa-fraud.ts` `scoreQaContent()`: chấm tuổi tài khoản, nội dung rỗng/ngắn, từ khoá kéo sang kênh riêng (`ib`, `zalo`, `telegram`, "liên hệ riêng"… — `BR-REVIEW-012` chỉ chặn số điện thoại và giá nên các từ này lọt), tự hỏi/đáp đánh giá của chính mình, dội nội dung trong 24 giờ. Dùng **cùng** `REVIEW_WEIGHTS` và cùng `fraudThresholds()` với đánh giá (`BR-FRAUD-009`: một bảng cấu hình, không mỗi luồng một bộ số).
  - `assertNotFraud()` gọi trong `askQuestion`/`answerQuestion`: đủ mức `reject` thì trả `400` **trước khi ghi** — cùng nguyên tắc `BR-FRAUD-002` (mức reject = nội dung không được sống trên hệ thống). Không đẩy cho admin bấm từ chối.
  - Vì sao không dùng lại `FakeReviewService.analyze`: hàm đó nhận `rating` và tra lịch sử đánh giá/IP của **một đánh giá**; Q&A không có số sao, dùng lại phải bịa `rating` rồi chấm sai.
  - Điểm **không lưu** vào CSDL (`ReviewQuestion`/`ReviewAnswer` không có cột điểm, thêm cột là đổi schema ngoài phạm vi) — dùng ngay để quyết định.
- Mã: `BR-REVIEW-013`; `BR-FRAUD-001`, `BR-FRAUD-002`, `BR-FRAUD-009`, `BR-REVIEW-012`; `AC-QA-010…019`
- File: `backend/src/fraud/{qa-fraud.ts,qa-fraud.spec.ts}`, `backend/src/reviews/review-qa.ts`, `backend/src/reviews/review-qa.spec.ts`
- Kiểm: `npx tsc --noEmit -p tsconfig.json` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **55 suite / 658 test** đạt; `npm run test:e2e` **103/103** đạt; `npx nest build` đạt
- Commit: `feat(fraud): chấm gian lận cho hỏi đáp, nối tín hiệu EXIF, thêm chặn người dùng`
- Còn lại: nội dung ở mức `flag` (60–79) vẫn vào hàng duyệt bình thường, không được đánh dấu "nghi ngờ" cho admin — cần cột điểm trên `review_questions`/`review_answers` để làm việc đó.

### Hỏi đáp dưới đánh giá, qua kiểm duyệt (DeepSeek Harness)

- Việc: `FR-REVIEW-011` / `ENG-037`. **Bài toán:** người đọc đánh giá còn thắc mắc ("cách âm thế nào?") nhưng không có chỗ hỏi; hỏi trong chat thì **chỉ một người biết**, người đọc sau phải hỏi lại. Đã thêm bảng `review_questions` + `review_answers` (kèm `status`, `moderatedAt`, `moderatedById`); API `GET/POST /reviews/:id/questions`, `POST /questions/:questionId/answers`, `PUT /questions|answers/:id/moderate`.
- **`BR-REVIEW-012`:** câu hỏi/đáp công khai **không được chứa số điện thoại hay giá** — đó là đường dẫn giao dịch ra ngoài nền tảng, nơi không có khiếu nại và không có đánh giá. `containsContactInfo()` chặn số Việt Nam (kể cả `+84`, có dấu cách/chấm/gạch) và các dạng giá ("4 triệu", "4tr", "4.000.000"). Thông điệp nói rõ **làm gì thay thế** ("hãy trao đổi trong chat"), không chỉ nói "không hợp lệ".
- **`BR-REVIEW-013`:** mọi câu hỏi/đáp tạo với `status = PENDING`; `listQuestions()` **chỉ** trả `APPROVED` (cả câu hỏi lẫn câu trả lời). Hiện ngay là vô hiệu hoá kiểm duyệt — nội dung bất kỳ sẽ sống tới khi admin thấy.
- **Chỉ người viết đánh giá hoặc chủ phòng trả lời được** — người không liên quan trả lời sẽ biến ô này thành nơi tán gẫu và có thể nói sai về phòng.
- Mã: `FR-REVIEW-011`, `ENG-037`; `BR-REVIEW-012`, `BR-REVIEW-013`, `BR-ADMIN-007`, `AC-QA-001…005`
- File: `backend/prisma/schema.prisma`, migration `20261129000017_add_review_qa`, `backend/src/reviews/{review-qa.ts,review-qa.spec.ts,review-qa.controller.ts,reviews.module.ts}`, `frontend/src/components/room/review-qa-block.tsx`, `frontend/src/lib/messages/review-qa.ts`, `frontend/src/lib/api/review.api.ts`
- Kiểm: migrate 37/37 áp Supabase; `npx jest src/reviews/review-qa` **21/21**; `npm test` 50 suite / **611 test**; backend build + eslint sạch; frontend `tsc` + `build` đạt, lint 0 error
- Commit: chưa commit
- Còn lại: (1) **`ReviewQaBlock` chưa gắn vào đâu** — khối đánh giá nằm trong `/rooms/[id]`, file đó **846 dòng, vượt trần 500** nên phải tách `WEB-002` trước khi nối; (2) **chưa nối vào `fraud`** dù spec ghi "câu hỏi/đáp cũng qua fraud" (`BR-REVIEW-013` mới làm phần kiểm duyệt, chưa chấm điểm gian lận); (3) chưa có màn admin duyệt câu hỏi/đáp chung hàng với đánh giá (`BR-ADMIN-007` mới có API); (4) chưa có E2E.
