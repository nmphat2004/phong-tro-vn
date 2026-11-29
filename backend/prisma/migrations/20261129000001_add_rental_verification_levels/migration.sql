-- FR-TRUST-002 / BR-TRUST-001…003: xác minh "đã thuê" theo 3 mức.
--
-- Vấn đề: `reviews.rentalVerified` là boolean và `reviews.service.ts` luôn gán
-- `true` khi có hội thoại — nghĩa là "đã nhắn tin", KHÔNG phải "đã thuê". Người
-- chưa thuê vẫn đánh giá được và vẫn được gắn huy hiệu, làm sai cả cột đó lẫn
-- uy tín chủ phòng.
--
-- Thay bằng enum 3 mức theo `LC-007`:
--   CONTACTED  (1) đã nhắn tin          → chỉ hiện "đã liên hệ", KHÔNG huy hiệu
--   LANDLORD_CONFIRMED (2) chủ xác nhận  → được huy hiệu "đã thuê"
--   BOTH_CONFIRMED (3) hai bên xác nhận  → được huy hiệu "đã thuê"
--
-- Dữ liệu cũ: `rentalVerified = true` trước đây chỉ có nghĩa "đã nhắn tin",
-- nên chuyển về `CONTACTED` — **không** suy thành mức 2/3 vì không có bằng
-- chứng chủ phòng xác nhận. Thà mất huy hiệu còn hơn gắn huy hiệu sai.
CREATE TYPE "RentalVerification" AS ENUM ('CONTACTED', 'LANDLORD_CONFIRMED', 'BOTH_CONFIRMED');

ALTER TABLE "reviews"
  ADD COLUMN "rentalVerification" "RentalVerification" NOT NULL DEFAULT 'CONTACTED';

-- Giữ cột cũ lại một thời gian, ghi giá trị đã suy từ nó để đối chiếu và để
-- đường lùi còn dữ liệu. Xoá ở migration sau khi đã kiểm.
UPDATE "reviews"
SET "rentalVerification" = 'CONTACTED'
WHERE "rentalVerified" = true;

-- Bất biến: mức 2/3 nghĩa là có xác nhận của chủ phòng. Ghi mốc thời gian để
-- `BR-TRUST-003` (thu hồi) biết ai xác nhận lúc nào.
ALTER TABLE "reviews"
  ADD COLUMN "landlordConfirmedAt" TIMESTAMP(3),
  ADD COLUMN "renterConfirmedAt" TIMESTAMP(3);

CREATE INDEX "reviews_rentalVerification_idx" ON "reviews"("rentalVerification");
