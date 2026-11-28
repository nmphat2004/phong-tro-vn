-- ENG-016: lưu kết quả chấm gian lận.
--
-- Trước: mỗi lần admin mở danh sách tin/đánh giá, hệ thống chấm lại toàn bộ
-- (6 luật + nhiều truy vấn mỗi dòng). Trang 10 dòng = 60+ truy vấn mỗi lần F5.
-- Sau: chấm một lần, lưu điểm + chi tiết; admin đọc bản mới nhất.
CREATE TABLE "fraud_scores" (
    "id" TEXT NOT NULL,
    "roomId" TEXT,
    "reviewId" TEXT,
    "score" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "details" JSONB NOT NULL,
    "reasons" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fraud_scores_pkey" PRIMARY KEY ("id")
);

-- Đúng một trong hai (tin hoặc đánh giá), không cả hai, không rỗng
ALTER TABLE "fraud_scores"
  ADD CONSTRAINT "fraud_scores_exactly_one_target"
  CHECK (
    ("roomId" IS NOT NULL AND "reviewId" IS NULL)
    OR ("roomId" IS NULL AND "reviewId" IS NOT NULL)
  );

ALTER TABLE "fraud_scores"
  ADD CONSTRAINT "fraud_scores_score_range" CHECK ("score" >= 0 AND "score" <= 100);

CREATE INDEX "fraud_scores_roomId_createdAt_idx"
  ON "fraud_scores"("roomId", "createdAt");

CREATE INDEX "fraud_scores_reviewId_createdAt_idx"
  ON "fraud_scores"("reviewId", "createdAt");

ALTER TABLE "fraud_scores"
  ADD CONSTRAINT "fraud_scores_roomId_fkey"
  FOREIGN KEY ("roomId") REFERENCES "rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "fraud_scores"
  ADD CONSTRAINT "fraud_scores_reviewId_fkey"
  FOREIGN KEY ("reviewId") REFERENCES "reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;
