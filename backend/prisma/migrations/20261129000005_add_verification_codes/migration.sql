-- ENG-039: xác minh danh tính để mở hạn mức tin (FR-ROOM-011 / BR-ROOM-012).
--
-- Vấn đề: `users.isVerified` không có cách nào bật lên qua API, nên mọi tài
-- khoản đều ở mức `UNVERIFIED` với hạn mức 3 tin — hạn mức 10 không ai chạm tới.
--
-- Dùng EMAIL chứ không SMS: dự án đã có `MailService` và luồng OTP quen thuộc
-- (băm mã, đếm số lần thử, hết hạn). Thêm nhà cung cấp SMS là thêm chi phí và
-- hợp đồng mới, chưa cần ở giai đoạn này.
CREATE TABLE "verification_codes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    -- Mục đích: hiện chỉ có xác minh danh tính; để cột riêng vì sau này có thể
    -- thêm mục đích khác (xác minh số điện thoại, xác minh giấy tờ)
    "purpose" TEXT NOT NULL DEFAULT 'ACCOUNT_VERIFICATION',
    -- Băm mã, KHÔNG lưu thô (khớp cách làm của `password_reset_codes`, API-009)
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_codes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "verification_codes_userId_purpose_idx"
  ON "verification_codes"("userId", "purpose");

-- Mỗi tài khoản chỉ một mã còn hiệu lực cho một mục đích: xin mã mới thì mã cũ
-- bị đánh dấu dùng rồi, không để hai mã cùng sống
CREATE UNIQUE INDEX "verification_codes_one_active"
  ON "verification_codes"("userId", "purpose")
  WHERE "usedAt" IS NULL;

ALTER TABLE "verification_codes"
  ADD CONSTRAINT "verification_codes_attempts_non_negative"
  CHECK ("attempts" >= 0);

ALTER TABLE "verification_codes"
  ADD CONSTRAINT "verification_codes_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
