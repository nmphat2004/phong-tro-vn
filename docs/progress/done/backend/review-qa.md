# Đã làm — backend — reviews (hỏi đáp dưới đánh giá)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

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
