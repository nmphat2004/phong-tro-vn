-- FR-LEASE-003 (bản gọn): chủ phòng ghi chỉ số điện/nước theo tháng.
--
-- Bảng gắn với **phòng** (chưa có hợp đồng thuê — bảng `leases` thuộc đợt 3).
-- Tiêu thụ = current - previous; tiền = tiêu thụ × unitPrice đã chép lại, nên
-- đổi đơn giá sau này không làm sai hoá đơn cũ (BR-MONEY-004).
CREATE TYPE "MeterKind" AS ENUM ('ELECTRICITY', 'WATER');

CREATE TABLE "meter_readings" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "kind" "MeterKind" NOT NULL,
    "period" TIMESTAMP(3) NOT NULL,
    "previous" DECIMAL(18,2) NOT NULL,
    "current" DECIMAL(18,2) NOT NULL,
    "unitPrice" DECIMAL(18,2) NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meter_readings_pkey" PRIMARY KEY ("id")
);

-- Mỗi phòng một chỉ số mỗi loại mỗi tháng; nhập lại thì sửa dòng cũ
CREATE UNIQUE INDEX "meter_readings_roomId_kind_period_key"
  ON "meter_readings"("roomId", "kind", "period");

CREATE INDEX "meter_readings_roomId_period_idx"
  ON "meter_readings"("roomId", "period");

-- BR-LEASE-010: chỉ số mới phải >= chỉ số cũ. Chặn ở CSDL để không lọt qua
-- bất kỳ đường ghi nào.
ALTER TABLE "meter_readings"
  ADD CONSTRAINT "meter_readings_current_not_below_previous"
  CHECK ("current" >= "previous");

ALTER TABLE "meter_readings"
  ADD CONSTRAINT "meter_readings_unitPrice_not_negative"
  CHECK ("unitPrice" >= 0);

ALTER TABLE "meter_readings"
  ADD CONSTRAINT "meter_readings_roomId_fkey"
  FOREIGN KEY ("roomId") REFERENCES "rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
