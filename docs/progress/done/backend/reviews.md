# Đã làm — backend — reviews

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->

### Viết unit test cho `ReviewsService` (Antigravity)

- Việc: viết `reviews.service.spec.ts` kiểm tra điều kiện đánh giá (chủ phòng bị chặn, chưa có hội thoại bị chặn, trùng đánh giá bị chặn), từ chối khi điểm gian lận `reject`, và cập nhật `avgRating`/`reviewCount` kể cả khi AI cảm xúc lỗi; thêm `moduleNameMapper` `^src/(.*)$` trong `backend/package.json`.
- Mã: `ENG-003`; `AC-REVIEW-001`, `AC-REVIEW-002`, `AC-REVIEW-004`, `AC-REVIEW-005`, `AC-REVIEW-006`
- File: `backend/src/reviews/reviews.service.spec.ts`, `backend/package.json`
- Kiểm: `npm test` (5/5 test `reviews.service.spec.ts` đạt); `npx eslint` đạt; `npm run build` đạt
- Commit: chưa commit
- Còn lại: `AC-REVIEW-003` (test tích hợp tranh chấp đồng thời với DB)
