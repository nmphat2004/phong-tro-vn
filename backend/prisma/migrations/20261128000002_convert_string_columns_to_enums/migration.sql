-- API-002: bốn cột chuỗi tự do → enum Prisma (ADR-014)
--
-- `prisma migrate diff` sinh ra `DROP COLUMN` + `ADD COLUMN`, tức là **mất dữ
-- liệu**. Migration này đổi kiểu tại chỗ bằng `USING` để giữ nguyên dữ liệu.
--
-- Giá trị đang dùng trong code (đã rà toàn bộ `backend/src`):
--   rooms.type        : room, house, shared, apartment, mini, service
--   reports.status    : pending, resolved, dismissed
--   notifications.type: NEW_MESSAGE, SAVED_ROOM, NEW_REVIEW,
--                       REVIEW_FLAGGED_FRAUD, ROOM_HIDDEN_FRAUD,
--                       ROOM_PENDING_FRAUD, ROOM_APPROVED_FRAUD
--   reviews.sentiment : positive, negative, neutral

-- CreateEnum
CREATE TYPE "RoomType" AS ENUM ('room', 'house', 'shared', 'apartment', 'mini', 'service');
CREATE TYPE "ReportStatus" AS ENUM ('pending', 'resolved', 'dismissed');
CREATE TYPE "NotificationType" AS ENUM ('NEW_MESSAGE', 'SAVED_ROOM', 'NEW_REVIEW', 'REVIEW_FLAGGED_FRAUD', 'ROOM_FLAGGED_FRAUD', 'ROOM_HIDDEN_FRAUD', 'ROOM_PENDING_FRAUD', 'ROOM_APPROVED_FRAUD');
CREATE TYPE "Sentiment" AS ENUM ('positive', 'negative', 'neutral');

-- rooms.type: giá trị lạ (nếu có) rơi về 'room' để không chặn migration
ALTER TABLE "rooms"
  ALTER COLUMN "type" TYPE "RoomType"
  USING (CASE
    WHEN "type" IN ('room', 'house', 'shared', 'apartment', 'mini', 'service') THEN "type"::"RoomType"
    ELSE 'room'::"RoomType"
  END);

-- reports.status
ALTER TABLE "reports"
  ALTER COLUMN "status" DROP DEFAULT;

ALTER TABLE "reports"
  ALTER COLUMN "status" TYPE "ReportStatus"
  USING (CASE
    WHEN "status" IN ('pending', 'resolved', 'dismissed') THEN "status"::"ReportStatus"
    ELSE 'pending'::"ReportStatus"
  END);

ALTER TABLE "reports"
  ALTER COLUMN "status" SET DEFAULT 'pending';

-- notifications.type
ALTER TABLE "notifications"
  ALTER COLUMN "type" TYPE "NotificationType"
  USING (CASE
    WHEN "type" IN (
      'NEW_MESSAGE', 'SAVED_ROOM', 'NEW_REVIEW', 'REVIEW_FLAGGED_FRAUD',
      'ROOM_FLAGGED_FRAUD', 'ROOM_HIDDEN_FRAUD', 'ROOM_PENDING_FRAUD',
      'ROOM_APPROVED_FRAUD'
    ) THEN "type"::"NotificationType"
    ELSE 'NEW_MESSAGE'::"NotificationType"
  END);

-- reviews.sentiment: giữ NULL, giá trị lạ thành NULL thay vì chặn migration
ALTER TABLE "reviews"
  ALTER COLUMN "sentiment" TYPE "Sentiment"
  USING (CASE
    WHEN "sentiment" IS NULL THEN NULL
    WHEN "sentiment" IN ('positive', 'negative', 'neutral') THEN "sentiment"::"Sentiment"
    ELSE NULL
  END);
