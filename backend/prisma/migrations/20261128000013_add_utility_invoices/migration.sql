-- FR-LEASE-003 (phần hoá đơn): hoá đơn điện nước theo tháng của một hợp đồng.
--
-- Trước đây chỉ có chỉ số; người thuê biết tiêu thụ nhưng không có "hoá đơn" để
-- đối chiếu với chủ phòng. Bảng này gom chỉ số của một tháng thành số tiền, và
-- ghi nhận hai bước xác nhận (ADR-019: ghi nhận, KHÔNG chuyển tiền).
--
-- `meter_readings` đã có `leaseId` (migration 20261128000012) nên hoá đơn truy
-- ngược được ra đúng lần ghi chỉ số nào.
CREATE TABLE "utility_invoices" (
    "id" TEXT NOT NULL,
    "leaseId" TEXT NOT NULL,
    "period" TIMESTAMP(3) NOT NULL,
    "electricityAmount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "waterAmount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    -- ADR-019: chỉ ghi nhận hai bên đã đối chiếu, không phải bằng chứng thanh toán
    "renterConfirmedAt" TIMESTAMP(3),
    "landlordConfirmedAt" TIMESTAMP(3),
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "utility_invoices_pkey" PRIMARY KEY ("id")
);

-- Mỗi hợp đồng một hoá đơn mỗi tháng
CREATE UNIQUE INDEX "utility_invoices_leaseId_period_key"
  ON "utility_invoices"("leaseId", "period");

CREATE INDEX "utility_invoices_leaseId_period_idx"
  ON "utility_invoices"("leaseId", "period");

ALTER TABLE "utility_invoices"
  ADD CONSTRAINT "utility_invoices_amounts_non_negative"
  CHECK ("electricityAmount" >= 0 AND "waterAmount" >= 0 AND "totalAmount" >= 0);

ALTER TABLE "utility_invoices"
  ADD CONSTRAINT "utility_invoices_leaseId_fkey"
  FOREIGN KEY ("leaseId") REFERENCES "lease_contracts"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
