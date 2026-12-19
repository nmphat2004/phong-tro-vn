# Đã làm — backend — reviews

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->

### Sổ xác minh "đã thuê" trên trang chi tiết tin (`ENG-020`)

- Việc: thêm `GET /rooms/:roomId/reviews/rental-ledger` (công khai) đếm đánh giá đã duyệt theo từng mức bằng một lượt `groupBy`, tách riêng `CONTACTED` (`BR-TRUST-002`) và không gộp điểm tổng hợp (`ADR-012`); web thêm `RentalLedgerBlock` ngay trước danh sách đánh giá ở `/rooms/[id]`.
- Mã: `ENG-020`, `FR-TRUST-002`, `BR-TRUST-001…003`, `LC-007`, `ADR-012`, `SCR-ROOM-07`; `AC-TRUST-060…065`
- File: `backend/src/reviews/{rental-ledger.ts,rental-ledger.spec.ts,reviews.controller.ts}`, `frontend/src/components/room/rental-ledger-block.tsx`, `frontend/src/app/(main)/rooms/[id]/page.tsx`, `frontend/src/lib/api/review.api.ts`, `frontend/src/lib/messages/rental-ledger.ts`
- Kiểm: theo commit gốc: `tsc`, `eslint src --max-warnings=0`, `npm test` 828, `nest build`, web lint/build đạt; đã kiểm API và UI `/rooms/[id]`
- Commit: `4eb0fb5` (bổ sung mục `done/` vì commit gốc chưa ghi)

### Thu hồi xác minh, hai bên tự xác nhận, xoá cột cũ (DeepSeek Harness)

- Việc: đóng nốt ba phần còn lại của `FR-TRUST-002`. (1) **Thu hồi** (`BR-TRUST-003`): thêm `revokedAt` + `revokedReason`, `POST /rooms/:roomId/reviews/:id/revoke-rental` (cần năng lực `REVIEW_MODERATE`), **không xoá đánh giá** — chỉ ghi vết; `showsRentalBadge()` để mọi chỗ hiển thị hỏi đúng "còn huy hiệu không". (2) **Hai bên tự xác nhận**: `POST /rooms/:roomId/reviews/:id/confirm-rental`, `raiseVerification()` nâng mức khi chưa có hợp đồng (chủ phòng hoặc người viết xác nhận; một bên → mức 2, hai bên → mức 3), và **không tự nâng lại được nếu đã bị thu hồi** — nếu không thì hai bên "báo sai" xong tự xác nhận lại, vô hiệu hoá việc thu hồi. (3) **Xoá cột `rentalVerified`** cũ (migration `20261129000002`), đã grep xác nhận không còn code nào đọc.
- Mã: `FR-TRUST-002`; `BR-TRUST-002`, `BR-TRUST-003`, `AC-TRUST-005…011`
- File: `backend/prisma/schema.prisma`, migration `20261129000002_add_revoked_at_drop_rental_verified`, `backend/src/reviews/{rental-verification.ts,rental-verification.spec.ts,reviews.service.ts,reviews.controller.ts,dto/revoke-rental.dto.ts}`, `backend/test/reviews-reports.e2e-spec.ts`, `frontend/src/types/index.ts`, `frontend/src/app/(main)/rooms/[id]/_components/room-reviews-section.tsx`
- Kiểm: migrate 22/22 áp; `npx jest src/reviews` **23/23**; `npm test` 30 suite / **251 test**; `npx jest --config ./test/jest-e2e.json test/reviews-reports` **16/16** trên Supabase thật (gồm: mức 2 sau chủ phòng xác nhận, mức 3 sau hai bên, người ngoài 403, không có quyền kiểm duyệt thì không thu hồi được); `npm run test:e2e` **56/56**; frontend tsc + build đạt; eslint sạch
- Commit: chưa commit
- **Phát hiện**: validation DTO chạy **trước** guard, nên lý do thu hồi sai định dạng trả `400` kể cả khi người gọi không có quyền — tôi giữ nguyên, không lộ thông tin gì và không có hại.
- Còn lại: web chưa có nút **thu hồi** (chỉ có ở API, dành cho admin); chưa có màn hiển thị lý do thu hồi cho người dùng.


### Xác minh "đã thuê" theo 3 mức thay vì luôn `true` (DeepSeek Harness)

- Việc: `FR-TRUST-002` / `ENG-020`. **Lỗi thật đã sửa**: `reviews.service.ts` luôn gán `rentalVerified: true` khi có hội thoại, nên người **chưa thuê** vẫn được gắn huy hiệu "đã thuê" — làm sai cả cột đó lẫn uy tín chủ phòng. Thay boolean bằng enum `RentalVerification` (`CONTACTED` \| `LANDLORD_CONFIRMED` \| `BOTH_CONFIRMED`) theo `LC-007`, cộng hai mốc `landlordConfirmedAt`/`renterConfirmedAt` cho `BR-TRUST-003` (thu hồi). Mức suy từ **hợp đồng thuê** (`FR-LEASE-001` vừa làm): không có hợp đồng → mức 1 (chỉ "đã liên hệ", **không** huy hiệu); có hợp đồng chủ phòng đã ký → mức 2; cả hai bên ký → mức 3. Chỉ mức 2–3 gắn huy hiệu (`BR-TRUST-002`).
- **Dữ liệu cũ**: 18 đánh giá có `rentalVerified = true` được chuyển về `CONTACTED`, **không** suy thành mức 2/3 — vì `true` cũ chỉ có nghĩa "đã nhắn tin", không có bằng chứng chủ phòng xác nhận. Thà mất huy hiệu còn hơn gắn huy hiệu sai.
- Mã: `FR-TRUST-002`, `ENG-020`; `BR-TRUST-001`, `BR-TRUST-002`, `BR-TRUST-003`, `LC-007`, `AC-TRUST-001…004`
- File: `backend/prisma/schema.prisma`, migration `20261129000001_add_rental_verification_levels`, `backend/src/reviews/{rental-verification.ts,rental-verification.spec.ts,reviews.service.ts,reviews.service.spec.ts}`
- Kiểm: migrate 21/21 áp Supabase; đối chiếu dữ liệu sau migration: 18 đánh giá cũ → `CONTACTED`; `npx jest src/reviews` 15/15; `npm test` 30 suite / **243 test**; `npx eslint src --max-warnings=0` exit 0
- Commit: chưa commit
- Còn lại: (1) **cột `rentalVerified` cũ chưa xoá** — giữ để đối chiếu và đường lùi, xoá ở migration sau; (2) chưa có đường **thu hồi** mức xác minh (`BR-TRUST-003`) và chưa có API cho người thuê tự xác nhận lên mức 3 trực tiếp trên đánh giá (hiện suy từ hợp đồng); (3) web chưa hiện nhãn 3 mức, vẫn dùng `rentalVerified` boolean cũ ở chỗ hiển thị.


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
