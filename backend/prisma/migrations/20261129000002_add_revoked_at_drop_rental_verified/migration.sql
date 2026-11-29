-- Hoàn tất FR-TRUST-002: thu hồi được (BR-TRUST-003) và dọn cột cũ.
--
-- 1. `revokedAt`: `BR-TRUST-003` yêu cầu trạng thái xác minh **thu hồi được**
--    khi hai bên báo sai hoặc theo kết luận khiếu nại, và **phải lưu vết**.
--    Thêm mốc thời gian thay vì xoá dòng — mất dấu là không đối chiếu được sau.
-- 2. Xoá cột `rentalVerified` (boolean) đã được thay bằng `rentalVerification`
--    ở migration 20261129000001. Đã đối chiếu: 18 dòng cũ đều chuyển về
--    `CONTACTED`, và code không còn đọc cột boolean này ở đâu.
ALTER TABLE "reviews"
  ADD COLUMN "revokedAt" TIMESTAMP(3),
  ADD COLUMN "revokedReason" TEXT;

-- Cột cũ không còn ai đọc (đã kiểm bằng grep toàn bộ backend/src và frontend/src)
ALTER TABLE "reviews" DROP COLUMN "rentalVerified";
