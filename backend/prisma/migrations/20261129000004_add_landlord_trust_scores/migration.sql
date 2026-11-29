-- FR-TRUST-003: điểm uy tín chủ phòng, có lý do từng thành phần.
--
-- Vì sao cần: `Room.avgRating` chỉ nói về MỘT phòng. Chủ có 10 tin, phản hồi
-- chậm, hay đổi giá sau khi khách đến xem thì không bị phản ánh ở đâu.
--
-- BR-TRUST-004: trọng số công khai trong `trust.config.ts`, đổi thì tăng
-- `modelVersion` để điểm cũ còn đối chiếu được.
-- BR-TRUST-006: điểm luôn kèm số mẫu + ngày tính; dưới ngưỡng mẫu thì không
-- hiện điểm.
CREATE TABLE "landlord_trust_scores" (
    "id" TEXT NOT NULL,
    "landlordId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    -- Lý do từng thành phần, KHÔNG chỉ một con số (spec yêu cầu rõ)
    "components" JSONB NOT NULL,
    "sampleSize" INTEGER NOT NULL,
    -- Đếm từng loại bằng chứng để người xem tự đánh giá độ tin của điểm
    "reviewCount" INTEGER NOT NULL DEFAULT 0,
    "verifiedReviewCount" INTEGER NOT NULL DEFAULT 0,
    "avgRating" DECIMAL(3,2) NOT NULL DEFAULT 0,
    "medianResponseHours" DECIMAL(8,2),
    "hiddenRoomCount" INTEGER NOT NULL DEFAULT 0,
    "upheldDisputeCount" INTEGER NOT NULL DEFAULT 0,
    "modelVersion" TEXT NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "landlord_trust_scores_pkey" PRIMARY KEY ("id")
);

-- Mỗi lần tính là một dòng (lịch sử), nên tra "bản mới nhất" theo landlordId
CREATE INDEX "landlord_trust_scores_landlordId_computedAt_idx"
  ON "landlord_trust_scores"("landlordId", "computedAt");

ALTER TABLE "landlord_trust_scores"
  ADD CONSTRAINT "landlord_trust_scores_score_range"
  CHECK ("score" >= 0 AND "score" <= 100);

ALTER TABLE "landlord_trust_scores"
  ADD CONSTRAINT "landlord_trust_scores_counts_non_negative"
  CHECK (
    "sampleSize" >= 0 AND "reviewCount" >= 0 AND "verifiedReviewCount" >= 0
    AND "hiddenRoomCount" >= 0 AND "upheldDisputeCount" >= 0
  );

ALTER TABLE "landlord_trust_scores"
  ADD CONSTRAINT "landlord_trust_scores_landlordId_fkey"
  FOREIGN KEY ("landlordId") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
