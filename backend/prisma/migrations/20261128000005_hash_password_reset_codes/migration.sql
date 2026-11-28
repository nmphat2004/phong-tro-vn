-- API-009: OTP lưu dạng băm + đếm số lần nhập sai (BR-AUTH-004, BR-DATA-003)
--
-- Trước: cột `code` lưu mã thô 6 số, ai đọc được bảng là đặt lại được mật khẩu
-- của bất kỳ ai; và không có giới hạn số lần thử nên dò 10^6 là xong.
-- Sau: `codeHash` (băm bằng bcrypt, service lo phần băm) + `attempts`.
--
-- Mã cũ chưa dùng (**0 dòng** ở thời điểm viết) bị vô hiệu thay vì chuyển đổi:
-- không thể băm lại từ mã đã mất nghĩa, và mọi mã đang chờ đều nên phát lại.
ALTER TABLE "password_reset_codes" ADD COLUMN "codeHash" TEXT;
ALTER TABLE "password_reset_codes" ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0;

UPDATE "password_reset_codes" SET "used" = true WHERE "used" = false;

ALTER TABLE "password_reset_codes" ALTER COLUMN "codeHash" SET NOT NULL;

DROP INDEX IF EXISTS "password_reset_codes_email_code_idx";
CREATE INDEX "password_reset_codes_email_idx" ON "password_reset_codes"("email");

ALTER TABLE "password_reset_codes" DROP COLUMN "code";
