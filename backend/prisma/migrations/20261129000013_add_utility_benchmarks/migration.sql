-- FR-MONEY-003: chuẩn điện nước theo quận.
--
-- Vì sao: mỗi chủ thu điện 3.500–4.500 đ/kWh, nước 25.000–40.000 đ/m³, không ai
-- biết mặt bằng chung. Người thuê bị thu cao mà không có căn cứ.
--
-- BR-DATA-009: bảng này ẨN DANH hoàn toàn — không `roomId`, không `userId`,
-- không địa chỉ. Chỉ `district` + `kind` + `period` (tháng) + số liệu thống kê.
-- Nếu có khoá ngoại tới `rooms` thì ai có quyền đọc bảng này sẽ suy ngược được
-- một hộ dùng bao nhiêu điện — đúng thứ BR-DATA-009 cấm.
CREATE TYPE "UtilityBenchmarkKind" AS ENUM ('ELECTRICITY', 'WATER');

CREATE TABLE "utility_benchmarks" (
    "id" TEXT NOT NULL,
    -- Quận/huyện đã chuẩn hoá chữ thường, ví dụ 'quan-1'
    "district" TEXT NOT NULL,
    "kind" "UtilityBenchmarkKind" NOT NULL,
    -- Kỳ thống kê dạng YYYY-MM. Không dùng ngày để không truy ngược được hộ.
    "period" TEXT NOT NULL,
    -- Đơn giá: đ/kWh với ELECTRICITY, đ/m³ với WATER
    "median" DECIMAL(18,2) NOT NULL,
    "p25" DECIMAL(18,2) NOT NULL,
    "p75" DECIMAL(18,2) NOT NULL,
    "sampleSize" INTEGER NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "utility_benchmarks_pkey" PRIMARY KEY ("id")
);

-- Mỗi quận một loại một kỳ chỉ có một bản
CREATE UNIQUE INDEX "utility_benchmarks_district_kind_period_key"
  ON "utility_benchmarks"("district", "kind", "period");

CREATE INDEX "utility_benchmarks_district_kind_idx"
  ON "utility_benchmarks"("district", "kind");

ALTER TABLE "utility_benchmarks"
  ADD CONSTRAINT "utility_benchmarks_values_positive"
  CHECK ("median" > 0 AND "p25" > 0 AND "p75" > 0);

-- BR-MONEY-011: không lưu bản dưới ngưỡng công bố (30 mẫu) để không ai vô tình
-- hiện số thiếu căn cứ. Ràng buộc ở CSDL, không chỉ ở code.
ALTER TABLE "utility_benchmarks"
  ADD CONSTRAINT "utility_benchmarks_min_samples"
  CHECK ("sampleSize" >= 30);
