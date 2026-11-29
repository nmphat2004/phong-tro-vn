-- FR-PRICE-004: lưu kết quả ước lượng giá để không tính lại mỗi lần xem.
--
-- Vì sao: `analytics` đã ước lượng giá nhưng kết quả chỉ sống trong một lần
-- gọi — xem tin 10 lần là 10 lần chạy mô hình. Bảng này lưu lại để gắn huy hiệu
-- lên tin và còn đối chiếu được về sau.
--
-- BR-PRICE-009: kết quả phải kèm số mẫu, ngày tính, phiên bản mô hình và câu
-- miễn trừ. Cột `sampleSize` + `modelVersion` + `computedAt` phục vụ đúng việc đó.
-- BR-PRICE-010: không hiện huy hiệu khi `< 5` mẫu — nên phải LƯU số mẫu, không
-- chỉ lưu nhãn.
CREATE TABLE "price_estimates" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "estimatedPrice" DECIMAL(18,2) NOT NULL,
    "minPrice" DECIMAL(18,2) NOT NULL,
    "maxPrice" DECIMAL(18,2) NOT NULL,
    -- Mức giá hiện tại của tin so với vùng: low | fair | high | very_high
    "level" TEXT NOT NULL,
    "sampleSize" INTEGER NOT NULL,
    "modelVersion" TEXT NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_estimates_pkey" PRIMARY KEY ("id")
);

-- Mỗi tin chỉ cần bản mới nhất, nhưng giữ lịch sử để đối chiếu khi đổi mô hình.
-- Tra "bản mới nhất" bằng index này.
CREATE INDEX "price_estimates_roomId_computedAt_idx"
  ON "price_estimates"("roomId", "computedAt");

ALTER TABLE "price_estimates"
  ADD CONSTRAINT "price_estimates_prices_non_negative"
  CHECK ("estimatedPrice" >= 0 AND "minPrice" >= 0 AND "maxPrice" >= 0);

ALTER TABLE "price_estimates"
  ADD CONSTRAINT "price_estimates_sampleSize_non_negative"
  CHECK ("sampleSize" >= 0);

ALTER TABLE "price_estimates"
  ADD CONSTRAINT "price_estimates_level_valid"
  CHECK ("level" IN ('low', 'fair', 'high', 'very_high'));

ALTER TABLE "price_estimates"
  ADD CONSTRAINT "price_estimates_roomId_fkey"
  FOREIGN KEY ("roomId") REFERENCES "rooms"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
