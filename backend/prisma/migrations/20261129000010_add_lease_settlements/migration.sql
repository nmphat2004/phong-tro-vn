-- FR-LEASE-005: tất toán trả phòng.
--
-- Vì sao: lúc trả phòng hai bên cãi nhau về cọc; không có bản tính nào cả hai
-- đồng ý. Bảng này là bản tính đó.
--
-- BR-LEASE-003: số trả lại = cọc − điện/nước còn nợ − hư hỏng đã có biên bản.
-- Số còn nợ KHÔNG vượt quá cọc; vượt thì phải có biên bản hai bên xác nhận.
-- BR-LEASE-005: chỉ được trừ hư hỏng khi có biên bản nhận phòng đủ hai bên.
-- BR-LEASE-013: không đóng hợp đồng khi còn khiếu nại đang mở.
CREATE TYPE "SettlementStatus" AS ENUM ('DRAFT', 'CONFIRMED', 'DISPUTED');

CREATE TABLE "lease_settlements" (
    "id" TEXT NOT NULL,
    "leaseId" TEXT NOT NULL,
    -- Chép lại cọc lúc tất toán: cọc trên hợp đồng không đổi, nhưng nếu có phụ
    -- lục thì con số dùng để tính phải là con số đang áp dụng
    "depositHeld" DECIMAL(18,2) NOT NULL,
    "unpaidUtilities" DECIMAL(18,2) NOT NULL DEFAULT 0,
    -- Mảng JSONB: [{ area, amount, note }] — mỗi mục PHẢI có trong biên bản
    "damages" JSONB NOT NULL,
    "damageTotal" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "refundAmount" DECIMAL(18,2) NOT NULL,
    "status" "SettlementStatus" NOT NULL DEFAULT 'DRAFT',
    "note" TEXT,
    -- Hai bên xác nhận: đủ cả hai thì chốt (BR-LEASE-003)
    "landlordConfirmedAt" TIMESTAMP(3),
    "renterConfirmedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lease_settlements_pkey" PRIMARY KEY ("id")
);

-- Một hợp đồng chỉ một bản tất toán
CREATE UNIQUE INDEX "lease_settlements_leaseId_key" ON "lease_settlements"("leaseId");

ALTER TABLE "lease_settlements"
  ADD CONSTRAINT "lease_settlements_amounts_non_negative"
  CHECK (
    "depositHeld" >= 0 AND "unpaidUtilities" >= 0
    AND "damageTotal" >= 0 AND "refundAmount" >= 0
  );

ALTER TABLE "lease_settlements"
  ADD CONSTRAINT "lease_settlements_leaseId_fkey"
  FOREIGN KEY ("leaseId") REFERENCES "lease_contracts"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
