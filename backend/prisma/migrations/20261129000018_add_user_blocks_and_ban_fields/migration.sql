-- BR-REC-002: bảng chặn người dùng + cột khoá tài khoản tách khỏi `isDeleted`.
--
-- Vì sao viết tay thay vì `prisma migrate dev`: `migrate dev` so schema với CSDL
-- rồi sinh luôn cả những lệch CÓ SẴN từ trước nhưng không liên quan việc này, và
-- trong lần chạy thử nó định:
--   1. xoá cột `roommate_profiles.id` (mất dữ liệu, đổi khoá chính),
--   2. đổi mọi cột tiền từ `NUMERIC(18,2)` về `DECIMAL(65,30)` — đảo ngược `API-004`,
--   3. tạo lại index `room_images_contentHash_idx` đã tồn tại (lỗi 42P07).
-- Migration này chỉ làm đúng hai việc của `BR-REC-002`, không chạm gì khác.

-- Cột khoá tài khoản, tách khỏi `isDeleted` (xem ghi chú ở `schema.prisma`).
ALTER TABLE "users" ADD COLUMN "bannedAt" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "banReason" TEXT;

-- Quan hệ chặn có hướng; unique để bấm hai lần không tạo hai dòng.
CREATE TABLE "user_blocks" (
    "id" TEXT NOT NULL,
    "blockerId" TEXT NOT NULL,
    "blockedId" TEXT NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_blocks_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "user_blocks_blockerId_blockedId_key"
    ON "user_blocks"("blockerId", "blockedId");

-- Tra theo chiều "ai đã chặn tôi" khi lọc gợi ý.
CREATE INDEX "user_blocks_blockedId_idx" ON "user_blocks"("blockedId");

ALTER TABLE "user_blocks"
    ADD CONSTRAINT "user_blocks_blockerId_fkey"
    FOREIGN KEY ("blockerId") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "user_blocks"
    ADD CONSTRAINT "user_blocks_blockedId_fkey"
    FOREIGN KEY ("blockedId") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
