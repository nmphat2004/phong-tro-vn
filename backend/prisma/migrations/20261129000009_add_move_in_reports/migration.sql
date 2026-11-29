-- FR-LEASE-002: biên bản nhận phòng.
--
-- Vì sao: khi trả phòng, chủ nói "hỏng cái này" mà không có ảnh lúc nhận. Không
-- có chứng từ thì BR-LEASE-003 (tất toán trừ cọc) không thi hành được — và
-- BR-LEASE-005 nói rõ biên bản + ảnh là **chứng từ bắt buộc** trước khi được
-- trừ cọc vì hư hỏng.
--
-- Thiết kế: biên bản gồm nhiều DÒNG (từng khu vực/thiết bị), mỗi dòng có tình
-- trạng + ảnh riêng. Ghi "cả phòng tốt" bằng một câu là thứ không đối chiếu được.
CREATE TYPE "MoveInItemCondition" AS ENUM (
  'GOOD',
  'MINOR_WEAR',
  'DAMAGED'
);

CREATE TABLE "move_in_reports" (
    "id" TEXT NOT NULL,
    "leaseId" TEXT NOT NULL,
    -- Chỉ số điện nước đầu kỳ, chép lại tại thời điểm nhận phòng
    "electricityReading" DECIMAL(18,2),
    "waterReading" DECIMAL(18,2),
    "note" TEXT,
    "landlordConfirmedAt" TIMESTAMP(3),
    "renterConfirmedAt" TIMESTAMP(3),
    -- Chỉ khi CẢ HAI xác nhận mới dùng được làm căn cứ (BR-LEASE-005)
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "move_in_reports_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "move_in_items" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    -- Khu vực / thiết bị: "Điều hoà", "Nhà vệ sinh", "Tường phòng ngủ"…
    "area" TEXT NOT NULL,
    "condition" "MoveInItemCondition" NOT NULL,
    "imageUrls" TEXT[],
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "move_in_items_pkey" PRIMARY KEY ("id")
);

-- Một hợp đồng chỉ một biên bản nhận phòng
CREATE UNIQUE INDEX "move_in_reports_leaseId_key" ON "move_in_reports"("leaseId");
CREATE INDEX "move_in_items_reportId_idx" ON "move_in_items"("reportId");

ALTER TABLE "move_in_reports"
  ADD CONSTRAINT "move_in_reports_leaseId_fkey"
  FOREIGN KEY ("leaseId") REFERENCES "lease_contracts"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "move_in_items"
  ADD CONSTRAINT "move_in_items_reportId_fkey"
  FOREIGN KEY ("reportId") REFERENCES "move_in_reports"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
